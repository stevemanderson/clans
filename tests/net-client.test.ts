// Checks for the relay client (Network play 02a, REQ-JOIN-2, 3, 8, 9): against the real relay over real sockets, and with a scripted
// socket for what a relay should never send. The client takes a socket factory, so the tests give it one built on ws that sets an Origin.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import WebSocket from "ws";
import { startRelay } from "../server/index";
import { RelayClient, safeText, validSessionId, type NetState, type SocketFactory, type SocketHandlers, type Timers } from "../src/net/client";
import { relayUrl } from "../src/net/browser-url";
import { RELAY_LOCAL_URL } from "../src/config/net";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) {
    failures++;
  }
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function until(test: () => boolean, ms = 1500): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (test()) {
      return true;
    }
    await sleep(10);
  }
  return test();
}

const ORIGIN = "https://clans.arbres.home";
const realTimers: Timers = { setInterval: (fn, ms) => setInterval(fn, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>) };

function wsFactory(port: number, origin: string | null = ORIGIN): SocketFactory {
  return (handlers: SocketHandlers) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/`, origin === null ? {} : { headers: { Origin: origin } });
    ws.on("open", () => handlers.onOpen());
    ws.on("message", (data) => handlers.onMessage(data.toString()));
    ws.on("close", (code, reason) => handlers.onClose(code, reason.toString()));
    ws.on("error", () => {});
    return { send: (t) => ws.readyState === WebSocket.OPEN && ws.send(t), close: () => ws.close() };
  };
}

function make(port: number, heartbeatMs = 100, origin: string | null = ORIGIN): { client: RelayClient; states: NetState[] } {
  const states: NetState[] = [];
  return { client: new RelayClient(wsFactory(port, origin), realTimers, (s) => states.push(s), heartbeatMs), states };
}

const logs: string[] = [];
const relay = await startRelay({ port: 0, allowedOrigins: [ORIGIN], limits: { heartbeatMs: 400 }, tickMs: 50, log: (l) => logs.push(l) });
const port = relay.port;

// ---- REQ-JOIN-2: the URL ----
check("J2 localhost uses the local relay", relayUrl({ protocol: "http:", hostname: "localhost", host: "localhost:5173" }) === RELAY_LOCAL_URL);
check("J2 an https page uses wss on its own host at /relay", relayUrl({ protocol: "https:", hostname: "clans.arbres.home", host: "clans.arbres.home" }) === "wss://clans.arbres.home/relay");
check("J2 an http page uses ws", relayUrl({ protocol: "http:", hostname: "clans.arbres.home", host: "clans.arbres.home" }).startsWith("ws://"));

// ---- REQ-JOIN-1: only Host and Join open a socket ----
{
  const dir = join(process.cwd(), "src", "scenes");
  const users = readdirSync(dir).filter((f) => f.endsWith(".ts") && /net\/browser|newBrowserClient/.test(readFileSync(join(dir, f), "utf8")));
  check("J1 only HostScene and JoinScene can open a socket", users.sort().join() === "HostScene.ts,JoinScene.ts", users.join());
}

// ---- hosting and joining against the real relay ----
const host = make(port);
host.client.start();
host.client.host(2);
check("J2 a host request waits for the socket and then creates", await until(() => host.client.state.phase === "hosting"), JSON.stringify(host.client.state));
const sid = host.client.state.id ?? "";
check("J2 the session ID is valid and the host holds its two seats", validSessionId(sid) && JSON.stringify(host.client.state.seats) === "[0,1]", JSON.stringify(host.client.state));

const joiner = make(port);
joiner.client.start();
joiner.client.join(sid, 2);
check("J2 a join with the ID is joined with its seats", await until(() => joiner.client.state.phase === "joined") && JSON.stringify(joiner.client.state.seats) === "[2,3]", JSON.stringify(joiner.client.state));
check("J5 the host hears the joiner's seats", await until(() => JSON.stringify(host.client.state.remoteSeats) === "[2,3]"), JSON.stringify(host.client.state.remoteSeats));

// A full session keeps the client on its socket, and a later join can be tried again.
const extra = make(port);
extra.client.start();
extra.client.join(sid, 1);
check("J8 a join over the cap is refused with the relay's words", await until(() => extra.client.state.message === "The party is full"), JSON.stringify(extra.client.state));
check("J8 a refused client is still open, not closed", extra.client.state.phase === "open");
extra.client.join("ZZZZZZ", 1);
check("J8 a wrong ID is refused with no such session, and the message is replaced", await until(() => extra.client.state.message === "No such session"), extra.client.state.message);

// ---- REQ-JOIN-3: the heartbeat keeps a client alive past the relay's limit ----
await sleep(900);
check("J3 heartbeats keep the host and joiner past the relay's 400 ms silence limit", host.client.state.phase === "hosting" && joiner.client.state.phase === "joined", `${host.client.state.phase} ${joiner.client.state.phase}`);

// ---- REQ-JOIN-9: leaving and a host that goes ----
joiner.client.leave();
check("J9 leaving closes the client", joiner.client.state.phase === "closed");
check("J9 the host hears the seats freed", await until(() => host.client.state.remoteSeats.length === 0), JSON.stringify(host.client.state.remoteSeats));
const joiner2 = make(port);
joiner2.client.start();
joiner2.client.join(sid, 1);
await until(() => joiner2.client.state.phase === "joined");
host.client.leave();
check("J9 a joiner is told when the host closes the session, with the relay's words", await until(() => joiner2.client.state.phase === "closed") && joiner2.client.state.closedReason === "The host left the session", joiner2.client.state.closedReason);

// ---- REQ-JOIN-8: a relay that refuses the connection, and one that is not there ----
{
  const bad = make(port, 100, "https://evil.example");
  bad.client.start();
  bad.client.host(1);
  check("J8 a dropped connection shows the relay's reason", await until(() => bad.client.state.phase === "closed") && bad.client.state.closedReason === "origin not allowed", bad.client.state.closedReason);
  const gone = make(1, 100);
  gone.client.start();
  gone.client.host(1);
  check("J8 a relay that is not there says it can't be reached", await until(() => gone.client.state.phase === "closed") && gone.client.state.closedReason === "Can't reach the relay", gone.client.state.closedReason);
}
{
  const bad = make(port);
  bad.client.start();
  bad.client.host(9);
  check("J4 the relay's error for a bad seat count is shown and the client stays open", await until(() => bad.client.state.message === "Seats must be 1 to 4") && bad.client.state.phase === "open", JSON.stringify(bad.client.state));
  bad.client.leave();
}

// ---- one request at a time ----
{
  const sent: string[] = [];
  let handlers!: SocketHandlers;
  const fake: SocketFactory = (h) => {
    handlers = h;
    return { send: (t) => sent.push(t), close: () => {} };
  };
  const c = new RelayClient(fake, realTimers, () => {}, 1000);
  c.start();
  handlers.onOpen();
  c.join("ABCDEF", 1);
  c.join("GHJKMN", 1);
  check("J8 a join while one is in flight is ignored", sent.filter((t) => t.includes('"join"')).length === 1, JSON.stringify(sent));
  handlers.onMessage(JSON.stringify({ type: "refused", reason: "No such session" }));
  c.join("GHJKMN", 1);
  check("J8 a join after the answer is sent", sent.filter((t) => t.includes('"join"')).length === 2);

  // What a relay should never send is ignored or closes, and never changes the state to something invalid.
  const before = JSON.stringify(c.state);
  handlers.onMessage(JSON.stringify({ type: "created", id: "NOTVALID", seats: [0] }));
  handlers.onMessage(JSON.stringify({ type: "joined", seats: ["x"] }));
  handlers.onMessage(JSON.stringify({ type: "joined", seats: [0, 1, 2, 3, 4] }));
  handlers.onMessage(JSON.stringify({ type: "mystery" }));
  handlers.onMessage("[1,2]");
  handlers.onMessage("null");
  check("J2 frames of the wrong shape or an unknown type change nothing", JSON.stringify(c.state) === before, JSON.stringify(c.state));
  handlers.onMessage("not json");
  check("J2 a frame that is not JSON closes the client", c.state.phase === "closed");
}
// ---- a relay that never answers, and the timers freed when a client is over ----
{
  let handlers!: SocketHandlers;
  let disposed = 0;
  const timers: Timers = { ...realTimers, dispose: () => disposed++ };
  const hang: SocketFactory = (h) => {
    handlers = h;
    return { send: () => {}, close: () => {} };
  };
  const never = new RelayClient(hang, timers, () => {}, 1000, 80);
  never.start();
  never.host(1);
  check("J8 a connection that never opens ends with 'Can't reach the relay'", await until(() => never.state.phase === "closed", 600) && never.state.closedReason === "Can't reach the relay", never.state.closedReason);
  check("J8 the timers are freed even though the socket never opened", disposed === 1, String(disposed));
  const silent = new RelayClient(hang, timers, () => {}, 1000, 80);
  silent.start();
  handlers.onOpen();
  silent.join("ABCDEF", 1);
  check("J8 a relay that opens but never answers ends with its own words", await until(() => silent.state.phase === "closed", 600) && silent.state.closedReason === "The relay did not answer", silent.state.closedReason);
  const answered = new RelayClient(hang, timers, () => {}, 1000, 80);
  answered.start();
  handlers.onOpen();
  answered.join("ABCDEF", 1);
  handlers.onMessage(JSON.stringify({ type: "refused", reason: "No such session" }));
  await sleep(200);
  check("J8 an answered request is not timed out afterwards", answered.state.phase === "open", answered.state.phase);
  answered.leave();
  // A host-side frame out of order changes nothing.
  const early = new RelayClient(hang, timers, () => {}, 1000);
  early.start();
  handlers.onOpen();
  early.host(1);
  handlers.onMessage(JSON.stringify({ type: "joined", seats: [2] }));
  handlers.onMessage(JSON.stringify({ type: "seatFreed", seats: [2] }));
  check("J2 a joined frame before created adds no remote seats", early.state.remoteSeats.length === 0 && early.state.phase === "open");
  handlers.onMessage(JSON.stringify({ type: "created", id: "ABCDEF", seats: [0] }));
  handlers.onMessage(JSON.stringify({ type: "joined", seats: [2] }));
  check("J2 once hosting, a joiner's seats are counted", early.state.phase === "hosting" && early.state.remoteSeats.join() === "2");
  early.leave();
}
check("J8 safeText keeps printable text only, and cuts it", safeText("a\u0000b\n<c>") === "ab<c>" && safeText("x".repeat(500)).length === 120 && safeText(7) === "");
check("J2 validSessionId checks the alphabet and length", validSessionId("ABCDEF") && !validSessionId("ABCDE") && !validSessionId("ABCDE0") && !validSessionId(123));

// ---- nothing in the logs of the relay ties back to a payload (REQ-SOCK-8 still holds with a real client) ----
check("J2 the relay's log holds no session ID", !logs.join("\n").includes(sid));

await relay.close();
if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("net-client: all checks passed");
process.exit(0);
