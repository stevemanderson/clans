// Checks for remote seats in the lobby (Network play 02b, REQ-SEAT-1 to 7): the pure rules, then a host and two joiners over the real relay.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import WebSocket from "ws";
import { startRelay } from "../server/index";
import { RelayClient, type SocketFactory, type SocketHandlers, type Timers } from "../src/net/client";
import { CLANS } from "../src/config/clans";
import { remoteDevice } from "../src/state/players";
import {
  applySeatMessage, applySeatsEvent, isLocked, isStartedMessage, lobbyView, LOBBY_MESSAGE_DOCS, NEW_REMOTE_SEAT, parseLobbyMessage, stepRemoteSeat, syncTable, validateRemoteSeat,
  type RemoteSeat, type RemoteTable,
} from "../src/state/remoteSeat";
import { renderRelayDoc } from "../src/relay/relay-doc";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) {
    failures++;
  }
}
const press = (...names: string[]) => ({ has: (a: string) => names.includes(a) });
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

// ---- REQ-SEAT-2: a joiner steps its seat as a guest ----
{
  let s: RemoteSeat = NEW_REMOTE_SEAT;
  check("S2 a remote seat starts on the sex choice", s.stage === "sex");
  s = stepRemoteSeat(s, press("right"));
  check("S2 right changes the sex", s.stage === "sex" && s.sexIndex === 1);
  s = stepRemoteSeat(s, press("confirm"));
  check("S2 confirm goes on to the clan with the sex chosen", s.stage === "clan" && s.sex === "female" && s.clanIndex === 0, JSON.stringify(s));
  s = stepRemoteSeat(s, press("right"));
  check("S2 right changes the clan", s.stage === "clan" && s.clanIndex === 1);
  s = stepRemoteSeat(s, press("confirm"));
  check("S2 confirm locks a guest", s.stage === "ready" && s.characterId === null && s.clanIndex === 1 && s.sex === "female", JSON.stringify(s));
  check("S2 a locked seat ignores everything but cancel", stepRemoteSeat(s, press("right", "confirm")) === s);
  const back = stepRemoteSeat(s, press("cancel"));
  check("S2 cancel unlocks back to the same clan choice", back.stage === "clan" && back.clanIndex === 1 && back.sex === "female");
  const first = stepRemoteSeat(NEW_REMOTE_SEAT, press("cancel"));
  check("S2 cancel on the first choice stays (the scene gives the seat up)", first === NEW_REMOTE_SEAT);
  check("S2 the guest path never offers a character, a name or a delete", stepRemoteSeat(NEW_REMOTE_SEAT, press("tabPrev")) === NEW_REMOTE_SEAT && stepRemoteSeat(NEW_REMOTE_SEAT, press("tabNext")) === NEW_REMOTE_SEAT);
  let wrap: RemoteSeat = { stage: "clan", clanIndex: 0, make: null, sex: "male" };
  wrap = stepRemoteSeat(wrap, press("left"));
  check("S2 left from the first clan wraps to the last", wrap.stage === "clan" && wrap.clanIndex === CLANS.length - 1);
}

// ---- REQ-SEAT-2: the host checks what it is sent ----
{
  const ok = validateRemoteSeat({ stage: "ready", clanIndex: 1, sex: "female" });
  check("S2 a valid locked seat is taken", ok?.stage === "ready" && ok.clanIndex === 1 && ok.characterId === null, JSON.stringify(ok));
  check("S2 a valid clan choice and sex choice are taken", validateRemoteSeat({ stage: "clan", clanIndex: 0, sex: "male" })?.stage === "clan" && validateRemoteSeat({ stage: "sex", sexIndex: 1 })?.stage === "sex");
  check("S2 fields the host does not know are dropped", JSON.stringify(validateRemoteSeat({ stage: "sex", sexIndex: 0, make: true, characterId: "x", extra: 1 })) === JSON.stringify({ stage: "sex", sexIndex: 0, make: false }));
  const bad: unknown[] = [
    null, 7, "ready", [], {}, { stage: "pick", cursor: 0 }, { stage: "busy" }, { stage: "delete", characterId: "a" },
    { stage: "ready", clanIndex: CLANS.length, sex: "male" }, { stage: "ready", clanIndex: -1, sex: "male" }, { stage: "ready", clanIndex: 0.5, sex: "male" },
    { stage: "ready", clanIndex: "0", sex: "male" }, { stage: "ready", clanIndex: 0, sex: "other" }, { stage: "ready", clanIndex: 0 },
    { stage: "sex", sexIndex: 2 }, { stage: "sex", sexIndex: NaN }, { stage: "clan", clanIndex: 0, sex: 1 },
  ];
  check("S2 every other shape is refused", bad.every((b) => validateRemoteSeat(b) === null), bad.filter((b) => validateRemoteSeat(b) !== null).map((b) => JSON.stringify(b)).join(" "));
}

// ---- REQ-SEAT-1, 6: the host's table of remote seats ----
{
  const groups = [[1, 2], [3]];
  let t: RemoteTable = syncTable({}, groups);
  check("S1 a joiner's seats appear in the table, waiting for a device", Object.keys(t).join() === "1,2,3" && t[1] === null && t[2] === null && t[3] === null);
  check("S1 syncing with nothing new is the same table", syncTable(t, groups) === t);
  t = applySeatMessage(t, groups, 1, { kind: "seat", index: 1, seat: { stage: "sex", sexIndex: 0 } });
  check("S2 a joiner's choice for its second seat lands on that relay seat", t[2]?.stage === "sex" && t[1] === null && t[3] === null, JSON.stringify(t));
  check("S2 a seat that has chosen is kept by the next sync", syncTable(t, groups)[2]?.stage === "sex");
  const fewer = syncTable(t, [[3]]);
  check("S6 a joiner that left frees its seats and their choices", Object.keys(fewer).join() === "3");
  const joinedAgain = syncTable(fewer, [[1, 2], [3]]);
  check("S6 a seat that is taken again starts empty", joinedAgain[2] === null && joinedAgain[1] === null);
}

// ---- REQ-SEAT-2: forged and late messages change nothing ----
{
  const groups = [[1, 2], [3]];
  const base = applySeatMessage(syncTable({}, groups), groups, 3, { kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 0, sex: "male" } });
  check("S2 the other joiner's own seat is taken", base[3]?.stage === "ready");
  const same = (m: unknown, from: number | null = 1): boolean => applySeatMessage(base, groups, from, m) === base;
  check("S2 a message for an index past the sender's seats is ignored", same({ kind: "seat", index: 2, seat: { stage: "sex", sexIndex: 0 } }));
  check("S2 a negative or fractional index is ignored", same({ kind: "seat", index: -1, seat: { stage: "sex", sexIndex: 0 } }) && same({ kind: "seat", index: 0.5, seat: { stage: "sex", sexIndex: 0 } }));
  check("S2 a sender that is not a joiner's first seat is ignored", same({ kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 0 } }, 2) && same({ kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 0 } }, null) && same({ kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 0 } }, 9));
  check("S2 a joiner cannot change another joiner's seat by naming it", applySeatMessage(base, groups, 1, { kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 1 }, seatNumber: 3, from: 3 })[3] === base[3]);
  check("S2 an unknown clan is ignored", same({ kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 99, sex: "male" } }));
  check("S2 a message of the wrong kind or shape is ignored", same({ kind: "other", index: 0, seat: null }) && same("seat") && same(null) && same([]) && same({ index: 0, seat: null }));
  let t = applySeatMessage(base, groups, 1, { kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 2, sex: "female" } });
  check("S2 a joiner can lock its seat", isLocked(t[1]));
  check("S2 a change to a locked seat is ignored", applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 0, sex: "male" } }) === t);
  check("S2 a locked seat can step back to its clan choice", applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: { stage: "clan", clanIndex: 2, sex: "female" } })[1]?.stage === "clan");
  check("S2 a locked seat cannot be given up, or sent back to the sex choice, or to another clan", applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: null }) === t && applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 0 } }) === t && applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: { stage: "clan", clanIndex: 0, sex: "female" } }) === t && applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: { stage: "clan", clanIndex: 2, sex: "male" } }) === t);
  t = applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: { stage: "clan", clanIndex: 2, sex: "female" } });
  t = applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: null });
  check("S2 after the step back a seat can be given up, and a second null changes nothing", t[1] === null && applySeatMessage(t, groups, 1, { kind: "seat", index: 0, seat: null }) === t);
}

// ---- REQ-SEAT-6: a seat freed and taken again never passes its choice on ----
{
  let groups: number[][] = [[2], [3]];
  let table = syncTable({}, groups);
  table = applySeatMessage(table, groups, 2, { kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 1, sex: "male" } });
  check("S6 the first joiner locked its seat", isLocked(table[2]));
  // Joiner A leaves and joiner C takes seat 2, both before the host looks.
  let step = applySeatsEvent(table, groups, "freed", [2]);
  check("S6 a freed seat is gone from the table and the groups", step.table[2] === undefined && JSON.stringify(step.groups) === "[[3]]");
  step = applySeatsEvent(step.table, step.groups, "joined", [2]);
  check("S6 a seat taken again starts empty, not locked with the old choice", step.table[2] === null && JSON.stringify(step.groups) === "[[2],[3]]", JSON.stringify(step.table));
  check("S6 the joiner that stayed keeps its seat's state", applySeatsEvent(table, groups, "freed", [2]).table[3] === table[3]);
  check("S6 a late message from the first joiner is read as the new holder's, never as a locked change", applySeatMessage(step.table, step.groups, 2, { kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 0, sex: "male" } })[2]?.stage === "ready" && (applySeatMessage(step.table, step.groups, 2, { kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 0 } })[2]?.stage === "sex"));
  groups = applySeatsEvent({}, [[3, 1]], "joined", [3, 1]).groups;
  check("S6 a joiner's seats are kept in order, so the first is the relay's tag", JSON.stringify(groups) === "[[1,3]]", JSON.stringify(groups));
}

// ---- REQ-SEAT-3: the lobby a joiner is sent ----
{
  const view = lobbyView([
    { seat: 0, kind: "local", text: "Keyboard  Guest", locked: false },
    { seat: 1, kind: "remote", text: "x".repeat(200), locked: true },
  ]);
  check("S3 the view is plain data with its text cut", view.slots.length === 2 && view.slots[1].text.length === 60);
  const parsed = parseLobbyMessage({ kind: "lobby", ...view });
  check("S3 a joiner reads a lobby message", parsed !== null && parsed.slots.length === 2 && parsed.slots[0].kind === "local");
  check("S3 a lobby message round-trips through JSON", JSON.stringify(parseLobbyMessage(JSON.parse(JSON.stringify({ kind: "lobby", ...view })))) === JSON.stringify(parsed));
  check("S3 a bad lobby message is refused", [null, 3, [], {}, { kind: "lobby" }, { kind: "lobby", slots: "x" }, { kind: "lobby", slots: [1] }, { kind: "lobby", slots: [{ seat: 9, kind: "local", text: "", locked: false }] }, { kind: "lobby", slots: [{ seat: 0, kind: "boss", text: "", locked: false }] }, { kind: "lobby", slots: [{ seat: 0, kind: "local", text: 1, locked: false }] }, { kind: "lobby", slots: Array.from({ length: 5 }, (_, i) => ({ seat: i % 4, kind: "local", text: "", locked: false })) }].every((p) => parseLobbyMessage(p) === null));
  check("S3 control characters are stripped from what is drawn", parseLobbyMessage({ kind: "lobby", slots: [{ seat: 0, kind: "local", text: "a\u0000\u001bb", locked: false }] })?.slots[0].text === "ab");
  check("S3 a started message is recognised", isStartedMessage({ kind: "started" }) && !isStartedMessage({ kind: "lobby" }) && !isStartedMessage(null));
}
check("S1 a remote seat is a device like any other, by its relay seat", remoteDevice(2) === "remote:2");

// ---- over the real relay: a host and two joiners ----
const ORIGIN = "https://clans.arbres.home";
const realTimers: Timers = { setInterval: (fn, ms) => setInterval(fn, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>) };
function factory(port: number): SocketFactory {
  return (handlers: SocketHandlers) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/`, { headers: { Origin: ORIGIN } });
    ws.on("open", () => handlers.onOpen());
    ws.on("message", (d) => handlers.onMessage(d.toString()));
    ws.on("close", (c, r) => handlers.onClose(c, r.toString()));
    ws.on("error", () => {});
    return { send: (t) => ws.readyState === WebSocket.OPEN && ws.send(t), close: () => ws.close() };
  };
}
const relay = await startRelay({ port: 0, allowedOrigins: [ORIGIN], limits: { heartbeatMs: 600 }, tickMs: 50, log: () => {} });
const make = (): RelayClient => new RelayClient(factory(relay.port), realTimers, () => {}, 100);

const host = make();
let table: RemoteTable = {};
const hostGot: unknown[] = [];
host.onForward = (from, _to, payload) => {
  hostGot.push(payload);
  table = applySeatMessage(table, host.state.joiners, from, payload);
};
const seatEvents: string[] = [];
host.onSeats = (change, seats) => seatEvents.push(`${change}:${seats.join(",")}`);
host.start();
host.host(2);
await until(() => host.state.phase === "hosting");

const a = make();
const aSaw: unknown[] = [];
a.onForward = (from, _to, payload) => {
  if (from === null) {
    aSaw.push(payload);
  }
};
a.start();
a.join(host.state.id!, 1);
await until(() => a.state.phase === "joined");
const b = make();
const bSaw: unknown[] = [];
b.onForward = (from, _to, payload) => {
  if (from === null) {
    bSaw.push(payload);
  }
};
b.start();
b.join(host.state.id!, 1);
await until(() => b.state.phase === "joined");
await until(() => host.state.joiners.length === 2);
check("S1 the client announces each joiner and each leaving, in order", seatEvents.join(" ") === "joined:2 joined:3", seatEvents.join(" "));
check("S1 the host hears each joiner as its own group", JSON.stringify(host.state.joiners) === "[[2],[3]]", JSON.stringify(host.state.joiners));
table = syncTable(table, host.state.joiners);

a.sendToHost({ kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 1, sex: "female" } });
b.sendToHost({ kind: "seat", index: 0, seat: { stage: "sex", sexIndex: 1 } });
check("S2 over the relay, each joiner's choice reaches the host tagged with its own seat", await until(() => isLocked(table[2]) && table[3]?.stage === "sex"), JSON.stringify(table));

// A joiner naming the other joiner's seat, in every way it can, changes nothing.
b.sendToHost({ kind: "seat", index: 0, seat: { stage: "ready", clanIndex: 0, sex: "male" }, from: 2, seatNumber: 2, fromSeat: 2 });
b.sendToHost({ kind: "seat", index: 1, seat: { stage: "ready", clanIndex: 0, sex: "male" } });
await sleep(150);
check(
  "S2 a forged message changes no one else's seat: the other joiner's seat keeps its clan, and the sender's own seat took only its own choice",
  isLocked(table[2]) && (table[2] as { clanIndex: number }).clanIndex === 1 && table[3]?.stage === "ready" && (table[3] as { clanIndex: number }).clanIndex === 0,
  JSON.stringify(table),
);

// The host sends each joiner the lobby, and a joiner reads only what it is sent.
const view = lobbyView([{ seat: 0, kind: "local", text: "Keyboard  Guest", locked: false }, { seat: 2, kind: "remote", text: "Guest", locked: true }]);
host.sendToSeat(2, { kind: "lobby", ...view });
check("S3 a joiner is sent the lobby over the relay", await until(() => aSaw.length === 1) && parseLobbyMessage(aSaw[0])?.slots.length === 2);
check("S3 the other joiner is not sent it", bSaw.length === 0, JSON.stringify(bSaw));

// ---- REQ-SEAT-6: a joiner leaves ----
a.leave();
check("S6 the host hears the seats freed, and its table drops them", await until(() => host.state.joiners.length === 1) && Object.keys((table = syncTable(table, host.state.joiners))).join() === "3", JSON.stringify(table));

// ---- REQ-SEAT-5: started ----
host.sendToSeat(3, { kind: "started" });
check("S5 a joiner is told the game has started", await until(() => bSaw.some(isStartedMessage)));
host.leave();
b.leave();
await relay.close();

// ---- REQ-SEAT-7: the reference lists the lobby messages ----
{
  const doc = readFileSync(resolve("references/documents/network-messages.md"), "utf8");
  check("S7 every lobby message is in the reference", LOBBY_MESSAGE_DOCS.every((m) => doc.includes(m.kind)) && doc.includes("## Lobby messages"));
  check("S7 the committed reference is what the generator writes", doc === renderRelayDoc());
}

if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("remote-seat: all checks passed");
process.exit(0);
