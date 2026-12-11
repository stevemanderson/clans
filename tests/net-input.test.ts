// Checks for controls over the wire (Network play 03, REQ-CTRL-2 to 7): the pure validation and the store, then a host and joiners over the real relay.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import WebSocket from "ws";
import { startRelay } from "../server/index";
import { RelayClient, type SocketFactory, type SocketHandlers, type Timers } from "../src/net/client";
import { attachHostControls } from "../src/net/hostControls";
import { CONTROLS_SEND_MS, REMOTE_STALE_MS } from "../src/config/net";
import { STICK_DEAD_ZONE } from "../src/config/input";
import { aimKind } from "../src/state/aimSettings";
import { remoteDevice, remoteSeatOf } from "../src/state/players";
import { clampStick, CONTROLS_MESSAGE_DOCS, controlsFrame, controlsMessage, PressKeeper, RemoteInputs, validateControls } from "../src/state/netInput";
import { closeActiveClient, setActiveClient } from "../src/net/active";
import { bindHostControls, remoteInputs } from "../src/net/remoteInputs";
import { renderRelayDoc } from "../src/relay/relay-doc";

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
const frame = (over: Record<string, unknown> = {}) => ({ index: 0, move: [0, 0], aim: null, down: [], pressed: [], ...over });
const msg = (...frames: unknown[]) => ({ kind: "controls", frames });
const len = (v: { x: number; y: number }) => Math.hypot(v.x, v.y);

// ---- REQ-CTRL-3: validation ----
{
  check("C3 a valid message gives its frames", validateControls(msg(frame({ move: [0.5, -0.5], down: ["attack"] })), 1)?.[0].move.x === 0.5);
  check("C3 a message that is not controls is null", [null, 1, "x", [], {}, { kind: "seat" }, { kind: "controls" }, { kind: "controls", frames: "x" }].every((p) => validateControls(p, 2) === null));
  const big = validateControls(msg(frame({ move: [5, 5], aim: [-9, 0] })), 1)![0];
  check("C3 a stick is clamped to the unit range, as a vector", len(big.move) <= 1 + 1e-9 && Math.abs(big.move.x - Math.SQRT1_2) < 1e-9 && big.aim !== null && big.aim.x === -1 && big.aim.y === 0);
  check("C3 clampStick keeps a stick inside the unit range unchanged", clampStick({ x: 0.3, y: -0.4 }).x === 0.3 && clampStick({ x: -2, y: 0 }).x === -1);
  check("C3 an aim below the dead zone is null", validateControls(msg(frame({ aim: [STICK_DEAD_ZONE / 2, 0] })), 1)![0].aim === null && validateControls(msg(frame({ aim: [0, 0] })), 1)![0].aim === null);
  check("C3 an aim past the dead zone is a unit direction", len(validateControls(msg(frame({ aim: [0.3, 0.4] })), 1)![0].aim!) - 1 < 1e-9 && Math.abs(len(validateControls(msg(frame({ aim: [0.3, 0.4] })), 1)![0].aim!) - 1) < 1e-9);
  const names = validateControls(msg(frame({ down: ["attack", "menu", "confirm", "cancel", "__proto__", 5, "skill", "attack"], pressed: ["menu", "skill"] })), 1)![0];
  check("C3 only attack and skill are known: every menu button and anything else is dropped", JSON.stringify(names.down) === '["attack","skill"]' && JSON.stringify(names.pressed) === '["skill"]', JSON.stringify(names));
  check("C3 a frame for a seat the sender does not have is ignored", validateControls(msg(frame({ index: 2 })), 2)!.length === 0 && validateControls(msg(frame({ index: -1 })), 2)!.length === 0 && validateControls(msg(frame({ index: 0.5 })), 2)!.length === 0 && validateControls(msg(frame({ index: "0" })), 2)!.length === 0);
  check("C3 a bad frame is left out and the others are still read", JSON.stringify(validateControls(msg(frame({ index: 0, move: "x" }), frame({ index: 1 })), 2)!.map((f) => f.index)) === "[1]");
  check("C3 numbers that are not finite are refused", [[NaN, 0], [Infinity, 0], [0, -Infinity], ["1", 0], [null, 0], [0], [0, 0, 0]].every((m) => validateControls(msg(frame({ move: m })), 1)!.length === 0) && validateControls(msg(frame({ aim: [NaN, 0] })), 1)!.length === 0);
  check("C3 an aim that is neither null nor a pair is refused", validateControls(msg(frame({ aim: "up" })), 1)!.length === 0 && validateControls(msg(frame({ aim: undefined })), 1)!.length === 0);
  check("C3 at most four frames are read", validateControls(msg(...[0, 1, 2, 3, 0, 1, 2, 3].map((index) => frame({ index }))), 4)!.length === 4 && validateControls(msg(frame({ index: 3 }), frame({ index: 3 }), frame({ index: 3 }), frame({ index: 3 }), frame({ index: 0 })), 4)!.every((f) => f.index !== 0));
  check("C3 one frame is kept for each seat, the last", validateControls(msg(frame({ index: 0, move: [1, 0] }), frame({ index: 0, move: [0, 1] })), 1)!.length === 1 && validateControls(msg(frame({ index: 0, move: [1, 0] }), frame({ index: 0, move: [0, 1] })), 1)![0].move.y === 1);
  check("C3 a list of more than eight names is refused", validateControls(msg(frame({ down: Array(9).fill("attack") })), 1)!.length === 0);
  check("C3 a frame that is not an object is skipped", validateControls(msg(null, 4, frame()), 1)!.length === 1);
  const extra = validateControls(msg(frame({ seat: 3, device: "keyboard", fromSeat: 2, toSeat: 0, hp: 999, pointer: [1, 1] })), 1)![0];
  check("C3 a frame holds only the known fields, whatever else is sent", JSON.stringify(Object.keys(extra).sort()) === '["aim","down","index","move","pressed"]', JSON.stringify(Object.keys(extra)));
}

// ---- REQ-CTRL-2: the joiner's frame ----
{
  const f = controlsFrame(1, { x: 0.123456, y: -0.5 }, { x: 0, y: 1 }, new Set(["attack", "menu", "up"]), ["skill", "cancel"]);
  const back = JSON.parse(JSON.stringify(controlsMessage([f])));
  const read = validateControls(back, 2)!;
  check("C2 a frame round-trips through JSON and is read back", read.length === 1 && read[0].index === 1 && read[0].move.x === 0.12 && read[0].aim?.y === 1 && JSON.stringify(read[0].down) === '["attack"]' && JSON.stringify(read[0].pressed) === '["skill"]');
  check("C2 a frame holds nothing about the game and no menu button", JSON.stringify(Object.keys(f as object).sort()) === '["aim","down","index","move","pressed"]' && !JSON.stringify(f).includes("menu") && !JSON.stringify(f).includes("cancel"));
  const full = controlsMessage([0, 1, 2, 3].map((i) => controlsFrame(i, { x: -0.55, y: -0.55 }, { x: -0.55, y: -0.55 }, ["attack", "skill"], ["attack", "skill"])));
  check("C2 four seats fit in 1024 bytes", JSON.stringify(full).length <= 1024, `${JSON.stringify(full).length} bytes`);
  const keeper = new PressKeeper();
  keeper.note(0, ["attack"]);
  keeper.note(0, ["menu", "skill"]);
  keeper.note(1, ["skill"]);
  check("C2 presses are kept between sends, once each, for the seat that made them", JSON.stringify(keeper.take(0)) === '["attack","skill"]' && JSON.stringify(keeper.take(0)) === "[]" && JSON.stringify(keeper.take(1)) === '["skill"]');
}

// ---- REQ-CTRL-4: the store ----
{
  const store = new RemoteInputs();
  const ok = (over: Record<string, unknown>) => validateControls(msg(frame(over)), 1)![0];
  store.ensure(2);
  check("C4 a seat that has sent nothing reads as neutral", JSON.stringify(store.read(2, 5000)) === JSON.stringify({ move: { x: 0, y: 0 }, stickAim: null, down: new Set(), pressed: new Set() }) && store.read(2, 5000)!.down.size === 0);
  store.ingest(2, ok({ move: [1, 0], aim: [0, 1], down: ["attack"], pressed: ["attack"] }), 6000);
  const first = store.read(2, 6010)!;
  check("C4 a remote seat reads like a local device: move, aim, held and pressed", first.move.x === 1 && first.stickAim?.y === 1 && first.down.has("attack") && first.pressed.has("attack"));
  const second = store.read(2, 6020)!;
  check("C4 a press is read once, a held button stays held", !second.pressed.has("attack") && second.down.has("attack") && second.move.x === 1);
  store.ingest(2, ok({ pressed: ["skill"] }), 6030);
  store.ingest(2, ok({ move: [0, -1], pressed: ["attack"] }), 6040);
  const burst = store.read(2, 6050)!;
  check("C4 a burst keeps the latest frame and every press since the last read", burst.move.y === -1 && burst.pressed.has("skill") && burst.pressed.has("attack") && burst.down.size === 0);
  store.ingest(2, ok({ move: [1, 1], down: ["skill"] }), 7000);
  const stale = store.read(2, 7000 + REMOTE_STALE_MS)!;
  check("C4 a seat silent for the stale time reads as neutral", stale.move.x === 0 && stale.move.y === 0 && stale.stickAim === null && stale.down.size === 0 && stale.pressed.size === 0);
  check("C4 a seat just inside the stale time still reads its last frame", (() => { store.ingest(2, ok({ move: [1, 0] }), 9000); return store.read(2, 9000 + REMOTE_STALE_MS - 1)!.move.x === 1; })());
  store.ingest(2, ok({ pressed: ["attack"] }), 9100);
  store.read(2, 9100 + REMOTE_STALE_MS);
  store.ingest(2, ok({}), 20000);
  check("C4 a press that went stale is not read late", store.read(2, 20001)!.pressed.size === 0);
  store.forget(2);
  check("C4 a seat that has left has no reading, and a late message does not bring it back", store.read(2, 1) === null && (store.ingest(2, ok({ move: [1, 0] }), 1), store.read(2, 2) === null) && store.known().length === 0);
  store.ensure(3);
  store.ensure(1);
  check("C4 the seats are known in order, and clear empties the store", JSON.stringify(store.known()) === "[1,3]" && (store.clear(), store.known().length === 0));
  check("C4 a remote device is named by its seat and read back", remoteDevice(3) === "remote:3" && remoteSeatOf("remote:3") === 3 && remoteSeatOf("keyboard") === null && remoteSeatOf("remote:x") === null && remoteSeatOf("remote:-1") === null);
  check("C4 a remote seat takes the defaults of a pad for its aim settings", aimKind(remoteDevice(2), null) === "pad.remote");
}

// ---- over the real relay ----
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

// The host has one local seat (seat 0), a joiner with two seats takes 1 and 2, another takes 3.
const host = make();
host.start();
host.host(1);
await until(() => host.state.phase === "hosting");
const a = make();
a.start();
a.join(host.state.id!, 2);
await until(() => a.state.phase === "joined");
const b = make();
b.start();
b.join(host.state.id!, 1);
await until(() => b.state.phase === "joined");
await until(() => host.state.joiners.length === 2);
check("C0 the joiners hold seats 1 and 2, and 3", JSON.stringify(host.state.joiners) === "[[1,2],[3]]", JSON.stringify(host.state.joiners));

const store = new RemoteInputs();
let nowMs = 100000;
const detach = attachHostControls(host, store, [1, 2, 3], () => nowMs);
check("C4 the host knows the party's remote seats", JSON.stringify(store.known()) === "[1,2,3]");
a.sendToHost(controlsMessage([controlsFrame(0, { x: 1, y: 0 }, null, ["attack"], ["attack"]), controlsFrame(1, { x: 0, y: -1 }, { x: 0, y: 1 }, [], ["skill"])]));
check("C4 over the relay a joiner's frames move its own seats, by their place", await until(() => store.read(1, nowMs + 1)?.move.x === 1 && store.read(2, nowMs + 1)?.move.y === -1));
check("C4 the second seat's aim and press arrived, and the other joiner's seat did not move", store.read(2, nowMs + 2)?.stickAim?.y === 1 && store.read(3, nowMs + 2)?.move.x === 0);

// A joiner naming another seat, in every way it can, moves only its own.
b.sendToHost({ kind: "controls", frames: [{ index: 0, move: [0, 1], aim: null, down: [], pressed: [], seat: 1, fromSeat: 1, device: "remote:1" }, { index: 1, move: [-1, 0], aim: null, down: [], pressed: [] }, { index: 2, move: [-1, 0], aim: null, down: [], pressed: [] }, { index: -1, move: [-1, 0], aim: null, down: [], pressed: [] }] });
check("C3 a joiner moves only its own seat, however it names another", await until(() => store.read(3, nowMs + 3)?.move.y === 1));
check("C3 and the other joiner's seats are untouched by it", store.read(1, nowMs + 4)?.move.x === 1 && store.read(2, nowMs + 4)?.move.y === -1);
a.sendToHost({ kind: "controls", frames: [{ index: 0, move: [1, 0], aim: null, down: ["menu", "confirm", "attack"], pressed: ["menu", "cancel"] }] });
await sleep(150);
const menu = store.read(1, nowMs + 5)!;
check("C3 a menu button over the wire never reaches the game", !menu.down.has("menu" as never) && !menu.pressed.has("menu" as never) && !menu.down.has("confirm" as never) && menu.down.has("attack") && menu.pressed.size === 0);
check("C3 the host's own seat 0 is never a remote seat, and a joiner cannot make one", store.read(0, nowMs) === null && (b.sendToHost(controlsMessage([controlsFrame(3, { x: 1, y: 1 }, null, [], [])])), true));
await sleep(100);
check("C3 nor a seat past the joiner's own", store.known().join() === "1,2,3" && store.read(0, nowMs) === null);

// A host message is not a joiner's controls, and a joiner's message cannot be taken for the host's.
host.sendToSeat(1, controlsMessage([controlsFrame(0, { x: -1, y: -1 }, null, ["attack"], [])]));
await sleep(100);
check("C3 the host's own message to a joiner is not read as controls", store.read(1, nowMs + 6)?.move.x === 1);

// Two joiners play for a while at the send rate with two seats and four frames: neither is dropped.
let a1 = 0;
const t0 = Date.now();
while (Date.now() - t0 < 2500) {
  a.sendToHost(controlsMessage([controlsFrame(0, { x: 0.5, y: 0.5 }, null, ["attack"], []), controlsFrame(1, { x: -0.5, y: 0 }, null, [], [])]));
  b.sendToHost(controlsMessage([controlsFrame(0, { x: 0, y: 0.5 }, null, [], ["skill"])]));
  a1++;
  await sleep(CONTROLS_SEND_MS);
}
check("C6 a joiner with two seats sends at the controls rate for seconds and is not dropped", a.state.phase === "joined" && b.state.phase === "joined" && a1 >= 40, `${a1} messages`);
check("C6 and the host still reads them", store.read(1, nowMs + 7)?.move.x === 0.5);

// A seat freed has no reading at once, and one taken again starts with nothing of the last holder's.
b.leave();
check("C4 a joiner that leaves has no reading for its seat", await until(() => store.read(3, nowMs + 8) === null));
const c = make();
c.start();
c.join(host.state.id!, 1);
await until(() => c.state.phase === "joined");
await sleep(100);
check("C4 a joiner that takes the freed seat is not a seat of the party, so it reads nothing", store.read(3, nowMs + 9) === null && JSON.stringify(host.state.joiners) === "[[1,2],[3]]");
c.sendToHost(controlsMessage([controlsFrame(0, { x: 1, y: 0 }, null, ["attack"], [])]));
await sleep(100);
check("C4 and what it sends does not make the seat one", store.read(3, nowMs + 10) === null && store.known().join() === "1,2");
detach();
check("C4 stopping the host's reading empties the store and ends the hooks", store.known().length === 0 && host.onForward === null && host.onSeats === null);
a.sendToHost(controlsMessage([controlsFrame(0, { x: 1, y: 0 }, null, [], [])]));
await sleep(100);
check("C4 and nothing is read after it", store.known().length === 0);

// ---- the session owns the reading: bound once, ended with the session ----
{
  const h = make();
  h.start();
  h.host(1);
  await until(() => h.state.phase === "hosting");
  const p = make();
  p.start();
  p.join(h.state.id!, 1);
  await until(() => p.state.phase === "joined" && h.state.joiners.length === 1);
  setActiveClient(h);
  bindHostControls(h, [1]);
  p.sendToHost(controlsMessage([controlsFrame(0, { x: 1, y: 0 }, null, [], [])]));
  check("S3 the bound reading hears the joiner's controls", await until(() => remoteInputs.read(1, performance.now())?.move.x === 1));
  p.leave();
  check("S3 a joiner that leaves is forgotten", await until(() => remoteInputs.read(1, performance.now()) === null));
  const q = make();
  q.start();
  q.join(h.state.id!, 1);
  await until(() => q.state.phase === "joined" && h.state.joiners.length === 1);
  q.sendToHost(controlsMessage([controlsFrame(0, { x: 0, y: 1 }, null, ["attack"], [])]));
  await sleep(150);
  check("S3 a new joiner on the freed seat never drives the whelp of the one who left, and nothing rebuilds it", remoteInputs.read(1, performance.now()) === null && remoteInputs.known().length === 0);
  closeActiveClient();
  check("S3 ending the session ends the reading", remoteInputs.known().length === 0 && h.onForward === null && h.onSeats === null);
  q.leave();
}

// ---- REQ-CTRL-7: the reference ----
{
  const doc = readFileSync(resolve("references/documents/network-messages.md"), "utf8");
  check("C7 the controls message is in the reference", CONTROLS_MESSAGE_DOCS.every((m) => doc.includes(m.kind)) && doc.includes("## Play messages"));
  check("C7 the committed reference is what the generator writes", doc === renderRelayDoc());
}
relay.close?.();
if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("net-input: all checks passed");
process.exit(0);
