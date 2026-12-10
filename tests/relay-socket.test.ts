// Checks for the relay's socket layer (Network play 01b, REQ-SOCK-1..8) over real WebSockets on a local port.
// The rules themselves are tests/relay.test.ts's; this suite checks the layer around them: frames in, effects out,
// the clock, the ceiling, the connection cap and the logs. Limits are shortened so nothing waits long.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { connect } from "node:net";
import WebSocket from "ws";
import { BAD_FRAME_REASON, MAX_PAYLOAD_BYTES, configFromEnv, startRelay, validateOrigins, type RunningRelay } from "../server/index";
import {
  NO_SUCH_SESSION_REASON,
  ORIGIN_DROP_REASON,
  PARTY_FULL_REASON,
  SESSION_ID_ALPHABET,
  SESSION_ID_LENGTH,
  rateDropReason,
  sizeDropReason,
  DEFAULT_RELAY_LIMITS,
} from "../src/relay/core";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) {
    failures++;
  }
}

const ORIGIN = "https://clans.arbres.home";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface Client {
  ws: WebSocket;
  frames: Array<Record<string, unknown>>;
  closed: { code: number; reason: string } | null;
  send(value: unknown): void;
  waitFor(type: string, ms?: number): Promise<Record<string, unknown> | undefined>;
  waitClosed(ms?: number): Promise<{ code: number; reason: string } | null>;
}

async function until(test: () => boolean, ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (test()) {
      return true;
    }
    await sleep(10);
  }
  return test();
}

// Opens a socket and resolves once it is open, or once the server refused the upgrade (`refusedStatus`).
function open(port: number, origin: string | null = ORIGIN): Promise<Client & { refusedStatus?: number }> {
  return new Promise((resolveClient) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/`, origin === null ? {} : { headers: { Origin: origin } });
    const client: Client & { refusedStatus?: number } = {
      ws,
      frames: [],
      closed: null,
      send: (value) => ws.send(typeof value === "string" ? value : JSON.stringify(value)),
      waitFor: async (type, ms = 1000) => {
        await until(() => client.frames.some((f) => f.type === type), ms);
        return client.frames.find((f) => f.type === type);
      },
      waitClosed: async (ms = 1500) => {
        await until(() => client.closed !== null, ms);
        return client.closed;
      },
    };
    ws.on("message", (data) => client.frames.push(JSON.parse(data.toString())));
    ws.on("close", (code, reason) => {
      client.closed = { code, reason: reason.toString() };
    });
    ws.on("unexpected-response", (_req, res) => {
      client.refusedStatus = res.statusCode;
      resolveClient(client);
    });
    ws.on("error", () => {});
    ws.on("open", () => resolveClient(client));
  });
}

function get(port: number, path: string): Promise<{ status: number; body: string }> {
  return fetch(`http://127.0.0.1:${port}${path}`).then(async (r) => ({ status: r.status, body: await r.text() }));
}

const logs: string[] = [];
const relay: RunningRelay = await startRelay({
  port: 0,
  allowedOrigins: [ORIGIN],
  limits: { heartbeatMs: 400 },
  tickMs: 50,
  log: (line) => logs.push(line),
});
const port = relay.port;

// ---- REQ-SOCK-8: health and 404 ----
{
  const ok = await get(port, "/healthz");
  check("S8 /healthz is 200 ok", ok.status === 200 && ok.body === "ok", JSON.stringify(ok));
  const other = await get(port, "/anything");
  check("S8 any other path is 404", other.status === 404);
}

// ---- REQ-SOCK-1, 2: create, join, and the connection ID is the server's ----
const host = await open(port);
host.send({ type: "create", seats: 2 });
const created = await host.waitFor("created");
const id = String(created?.id ?? "");
check(
  "S1 create returns a session ID of the right shape",
  id.length === SESSION_ID_LENGTH && [...id].every((c) => SESSION_ID_ALPHABET.includes(c)),
  id,
);
check("S1 created lists the host's two seats", JSON.stringify(created?.seats) === "[0,1]", JSON.stringify(created?.seats));

const joiner = await open(port);
joiner.send({ type: "join", id, seats: 1 });
const joined = await joiner.waitFor("joined");
check("S1 a join with the ID is joined", joined !== undefined && JSON.stringify(joined.seats) === "[2]", JSON.stringify(joined));
// Every client must heartbeat inside the period (REQ-RELAY-6), or the core drops it.
const keepAlive = setInterval(() => {
  for (const c of [host, joiner]) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.send({ type: "heartbeat" });
    }
  }
}, 100);
check("S1 the host is told", (await host.waitFor("joined")) !== undefined);

// A client-supplied connectionId or seat is data, not routing: the joiner claims to be the host and names seat 1.
joiner.send({ type: "message", connectionId: "c1", seat: 0, payload: { hello: 1 } });
const forwarded = await host.waitFor("forward");
check(
  "S2 a joiner's message reaches the host tagged with the joiner's seat, whatever fields it carries",
  forwarded !== undefined && forwarded.fromSeat === 2 && JSON.stringify(forwarded.payload) === '{"hello":1}',
  JSON.stringify(forwarded),
);
host.send({ type: "message", seat: 2, payload: "back" });
const back = await joiner.waitFor("forward");
check("S2 the host's message reaches the named seat", back !== undefined && back.payload === "back", JSON.stringify(back));

// ---- the fifth seat ----
{
  const extra = await open(port);
  extra.send({ type: "join", id, seats: 2 });
  const refused = await extra.waitFor("refused");
  check("S2 a join over the cap is refused", refused?.reason === PARTY_FULL_REASON, JSON.stringify(refused));
  const wrong = await open(port);
  wrong.send({ type: "join", id: "ZZZZZZ", seats: 1 });
  check("S2 an unknown ID is refused with no such session", (await wrong.waitFor("refused"))?.reason === NO_SUCH_SESSION_REASON);
  extra.ws.close();
  wrong.ws.close();
}

// ---- nothing crosses sessions ----
{
  const hostB = await open(port);
  hostB.send({ type: "create", seats: 1 });
  const idB = String((await hostB.waitFor("created"))?.id);
  joiner.send({ type: "message", seat: 1, id: idB, payload: "to-b" });
  await sleep(200);
  check("S2 a joiner naming another session's ID reaches nobody there", !hostB.frames.some((f) => f.type === "forward"));
  hostB.ws.close();
}

clearInterval(keepAlive);

// ---- REQ-SOCK-2, 4: bad frames are dropped and a dropped socket is ignored ----
{
  for (const [name, sender] of [
    ["not JSON", (c: Client) => c.send("not json")],
    ["a JSON array", (c: Client) => c.send("[1]")],
    ["an unknown type", (c: Client) => c.send({ type: "connect" })],
    ["a binary frame", (c: Client) => c.ws.send(Buffer.from([1, 2, 3]))],
  ] as Array<[string, (c: Client) => void]>) {
    const c = await open(port);
    sender(c);
    const closed = await c.waitClosed();
    check(`S2 ${name} is dropped as a bad frame`, closed?.code === 1008 && closed.reason === BAD_FRAME_REASON, JSON.stringify(closed));
  }
  // After the drop and before the socket closes, a create must not be handled.
  const c = await open(port);
  c.send("not json");
  c.send({ type: "create", seats: 1 });
  await c.waitClosed();
  check("S4 a frame sent after the drop is ignored", !c.frames.some((f) => f.type === "created"), JSON.stringify(c.frames));
}

// ---- REQ-SOCK-3, 6: the core's size limit, then the ceiling ----
{
  const big = await open(port);
  big.send({ type: "message", payload: "x".repeat(DEFAULT_RELAY_LIMITS.maxMessageBytes) });
  const closed = await big.waitClosed();
  check(
    "S3 an oversized frame closes with 1008 and the core's size reason",
    closed?.code === 1008 && closed.reason === sizeDropReason(DEFAULT_RELAY_LIMITS),
    JSON.stringify(closed),
  );
  const huge = await open(port);
  huge.send({ type: "message", payload: "x".repeat(MAX_PAYLOAD_BYTES) });
  const hugeClosed = await huge.waitClosed();
  check("S6 a frame over the ceiling closes with 1009", hugeClosed?.code === 1009, JSON.stringify(hugeClosed));
}

// ---- the size limit applies to every frame, not only `message` ----
for (const frame of [{ type: "heartbeat" }, { type: "create", seats: 1 }, { type: "join", id: "ABCDEF", seats: 1 }]) {
  const c = await open(port);
  c.send({ ...frame, pad: "x".repeat(DEFAULT_RELAY_LIMITS.maxMessageBytes) });
  const closed = await c.waitClosed();
  check(
    `S3 a padded ${frame.type} frame is dropped for its size`,
    closed?.code === 1008 && closed.reason === sizeDropReason(DEFAULT_RELAY_LIMITS),
    JSON.stringify(closed),
  );
}

// ---- upgrades only on the root path ----
{
  const other = await new Promise<number | undefined>((resolveStatus) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/elsewhere`, { headers: { Origin: ORIGIN } });
    ws.on("unexpected-response", (_req, res) => resolveStatus(res.statusCode));
    ws.on("error", () => {});
    ws.on("open", () => resolveStatus(undefined));
  });
  check("S1 an upgrade on another path is a 404", other === 404, String(other));
}

// ---- raw upgrade requests must not be able to end the process ----
function rawUpgrade(rawPort: number, target: string, reset: boolean): Promise<void> {
  return new Promise((done) => {
    const sock = connect(rawPort, "127.0.0.1", () => {
      sock.write(
        `GET ${target} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
          `Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\nOrigin: ${ORIGIN}\r\n\r\n`,
      );
      if (reset) {
        sock.resetAndDestroy();
      }
    });
    sock.on("error", () => {});
    sock.on("close", () => done());
    setTimeout(() => {
      sock.destroy();
      done();
    }, 300);
  });
}
{
  for (const target of ["//", "//[", "/%zz", "http://[::1", "/x?y"]) {
    await rawUpgrade(port, target, false);
  }
  await rawUpgrade(port, "/elsewhere", true);
  const capped = await startRelay({ port: 0, allowedOrigins: [ORIGIN], maxConnections: 1, log: () => {} });
  const holder = await open(capped.port);
  await rawUpgrade(capped.port, "/", true);
  await rawUpgrade(capped.port, "/", false);
  check("S7 a malformed target or a reset after a refusal leaves the relay serving", (await get(port, "/healthz")).status === 200);
  check("S7 the capped relay still serves after resets over the cap", (await get(capped.port, "/healthz")).status === 200);
  holder.ws.close();
  await capped.close();
}

// ---- origins in the config ----
for (const bad of ["null", "*", "clans.arbres.home", "https://a/", "https://a/path", "ftp://a", " https://a"]) {
  let message = "";
  try {
    validateOrigins([bad]);
  } catch (error) {
    message = (error as Error).message;
  }
  check(`S7 ALLOWED_ORIGINS rejects "${bad}"`, message.startsWith("ALLOWED_ORIGINS"), message);
}
{
  let message = "";
  try {
    validateOrigins([ORIGIN, "http://localhost:5173"]);
  } catch (error) {
    message = (error as Error).message;
  }
  check("S7 ALLOWED_ORIGINS accepts scheme://host[:port]", message === "", message);
}

// ---- rate limit ----
{
  const flood = await open(port);
  for (let i = 0; i < 80; i++) {
    flood.send({ type: "heartbeat" });
  }
  const closed = await flood.waitClosed();
  check("S3 a flood is dropped with the rate reason", closed?.code === 1008 && closed.reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(closed));
}

// ---- REQ-SOCK-7: origins ----
{
  const bad = await open(port, "https://evil.example");
  check("S7 a wrong origin is dropped", (await bad.waitClosed())?.reason === ORIGIN_DROP_REASON);
  const none = await open(port, null);
  check("S7 a missing origin is dropped", (await none.waitClosed())?.reason === ORIGIN_DROP_REASON);
  const closedList = await startRelay({ port: 0, allowedOrigins: [], log: () => {} });
  const refusedAll = await open(closedList.port);
  check("S7 an empty origin list refuses every origin", (await refusedAll.waitClosed())?.reason === ORIGIN_DROP_REASON);
  await closedList.close();
}

// ---- REQ-SOCK-7: the connection cap ----
{
  const capped = await startRelay({ port: 0, allowedOrigins: [ORIGIN], maxConnections: 2, log: () => {} });
  const a = await open(capped.port);
  const b = await open(capped.port);
  const c = await open(capped.port);
  check("S7 an upgrade over the cap gets 503", c.refusedStatus === 503, String(c.refusedStatus));
  check("S7 the two within the cap are open", a.ws.readyState === WebSocket.OPEN && b.ws.readyState === WebSocket.OPEN);
  a.ws.close();
  b.ws.close();
  await capped.close();
}

// ---- REQ-SOCK-5: the clock; a silent host closes the session, a leaving joiner frees its seat ----
{
  const h = await open(port);
  h.send({ type: "create", seats: 1 });
  const sid = String((await h.waitFor("created"))?.id);
  const j = await open(port);
  j.send({ type: "join", id: sid, seats: 1 });
  await j.waitFor("joined");
  const beat = setInterval(() => j.ws.readyState === WebSocket.OPEN && j.send({ type: "heartbeat" }), 100);
  const closedFrame = await j.waitFor("sessionClosed", 2000);
  clearInterval(beat);
  check("S5 a silent host's session closes and the joiner is told", closedFrame !== undefined, JSON.stringify(closedFrame));
  const hostClosed = await h.waitClosed();
  check("S5 the silent host's own socket is closed", hostClosed !== null, JSON.stringify(hostClosed));

  const h2 = await open(port);
  h2.send({ type: "create", seats: 1 });
  const sid2 = String((await h2.waitFor("created"))?.id);
  const beat2 = setInterval(() => h2.ws.readyState === WebSocket.OPEN && h2.send({ type: "heartbeat" }), 100);
  const j2 = await open(port);
  j2.send({ type: "join", id: sid2, seats: 2 });
  await j2.waitFor("joined");
  j2.ws.close();
  const freed = await h2.waitFor("seatFreed");
  check("S4 a joiner's socket closing frees its seats and tells the host", JSON.stringify(freed?.seats) === "[1,2]", JSON.stringify(freed));
  clearInterval(beat2);
  h2.ws.close();
}

// ---- REQ-SOCK-8: the logs hold no payload, ID or origin ----
{
  const secret = "SECRET-PAYLOAD-9137";
  const h = await open(port);
  h.send({ type: "create", seats: 1 });
  const sid = String((await h.waitFor("created"))?.id);
  h.send({ type: "message", seat: 9, payload: secret });
  await sleep(100);
  const all = logs.join("\n");
  check("S8 no log line holds a payload", !all.includes(secret));
  check("S8 no log line holds a session ID or an origin", !all.includes(sid) && !all.includes(ORIGIN));
  check("S8 the logs do record connects and closes", /connect c\d+/.test(all) && /close c\d+/.test(all));
  h.ws.close();
}

// ---- REQ-SOCK-7: config ----
{
  check("S7 an unset ALLOWED_ORIGINS is an empty list", configFromEnv({}).allowedOrigins.length === 0);
  check(
    "S7 ALLOWED_ORIGINS is split and trimmed",
    JSON.stringify(configFromEnv({ ALLOWED_ORIGINS: " https://a , https://b ,," }).allowedOrigins) === '["https://a","https://b"]',
  );
  let message = "";
  try {
    configFromEnv({ PORT: "abc" });
  } catch (error) {
    message = (error as Error).message;
  }
  check("S7 a bad PORT throws naming the field", message.startsWith("PORT"), message);
  message = "";
  try {
    configFromEnv({ PORT: "" });
  } catch (error) {
    message = (error as Error).message;
  }
  check("S7 an empty PORT is an error, not a random port", message.startsWith("PORT"), message);
  message = "";
  try {
    configFromEnv({ MAX_CONNECTIONS: "0" });
  } catch (error) {
    message = (error as Error).message;
  }
  check("S7 a bad MAX_CONNECTIONS throws naming the field", message.startsWith("MAX_CONNECTIONS"), message);
}

// ---- REQ-SOCK-5: no Math.random in the service ----
{
  const source = readFileSync(resolve("server/index.ts"), "utf8");
  check("S5 server/index.ts never calls Math.random", !/Math\.random/.test(source));
  check("S5 server/index.ts draws from crypto.getRandomValues", source.includes("crypto.getRandomValues"));
}

await relay.close();
if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("relay-socket: all checks passed");
process.exit(0);
