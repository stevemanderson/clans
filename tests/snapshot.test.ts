// Checks for snapshots (Network play 04a, REQ-SNAP-1 to 3, 5 to 7): the pure builder and checker, the size over every map, and a host with joiners over the real relay.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import WebSocket from "ws";
import { startRelay } from "../server/index";
import { RelayClient, type SocketFactory, type SocketHandlers, type Timers } from "../src/net/client";
import { SNAPSHOT_BUDGET_BYTES, SNAPSHOT_SEND_MS } from "../src/config/net";
import { ACADEMY } from "../src/config/maps";
import { TRIALS } from "../src/config/trials";
import { GEAR_LAYER_ORDER } from "../src/config/equipment";
import {
  buildSnapshot, effectBits, EventLog, EVENT_BURST, EVENT_FLASH_CREATURE, EVENT_FLASH_WHELP, EVENT_SWING, FX_FREEZE, FX_POISON, MAX_BODIES, MAX_CREATURES, MAX_DROPS, MAX_EVENTS, MAX_MINIONS, MAX_SHOTS,
  angleDeg, dirOf, parseSnapshot, readWhelp, SHOT_ENEMY, SHOT_FIREBALL, SHOT_WHELP, SNAPSHOT_MESSAGE_DOCS, fitSnapshot, snapshotMessage, SnapshotKeeper, type SnapWhelp, type WorldView,
} from "../src/state/snapshot";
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

const whelp = (seat: number, over: Partial<SnapWhelp> = {}): SnapWhelp => ({
  seat, x: 100.123, y: 200.987, aimX: 0.70711, aimY: -0.70711, face: "down", frame: 1, down: false, clan: "ember", color: 0x33aaff, sex: "female",
  worn: GEAR_LAYER_ORDER.map((_, i) => (i % 2 === 0 ? `iron_item_${i}` : null)), hp: 18, maxHp: 24, xp: 130, level: 3, unspent: 2, gold: 55, fx: FX_POISON, cooldown: 1.234, charge: 0.4567, ready: true, ...over,
});
function world(over: Partial<WorldView> = {}): WorldView {
  return {
    map: "Training ground", phase: "trial", trial: { id: "trial-1", sec: 12.345, defeated: 3, boss: null },
    whelps: [whelp(0), whelp(1)],
    creatures: [
      { i: 0, type: "goblin", x: 50.55, y: 60.66, hp: 7, fx: 0, engaged: true, defeated: false },
      { i: 1, type: "goblin", x: 70, y: 80, hp: 0, fx: 0, engaged: false, defeated: true },
      { i: 2, type: "slime", x: 90, y: 91, hp: 3, fx: FX_FREEZE, engaged: false, defeated: false },
    ],
    minions: [{ type: "skeleton", x: 10.14, y: 11.16, hp: 4, maxHp: 6, leftSec: 8.88 }],
    bodies: [{ type: "goblin", x: 70, y: 80, leftSec: 5.55 }],
    shots: [{ kind: SHOT_WHELP, x: 1.11, y: 2.22, dx: 1, dy: 0 }, { kind: SHOT_ENEMY, x: 3, y: 4, dx: 0, dy: 1 }, { kind: SHOT_FIREBALL, x: 5, y: 6, dx: -1, dy: 0 }],
    drops: [{ col: 4, row: 5, item: "potion", count: 2, owner: 1 }],
    notice: "Saved",
    ...over,
  };
}
const size = (v: unknown): number => new TextEncoder().encode(JSON.stringify(snapshotMessage(v as never))).length;

// ---- REQ-SNAP-1: the snapshot ----
{
  const snap = buildSnapshot(world(), 7, []);
  check("P1 the snapshot is plain data that survives JSON unchanged", JSON.stringify(JSON.parse(JSON.stringify(snap))) === JSON.stringify(snap));
  const walk = (v: unknown, path = "snapshot"): string | null => {
    if (typeof v === "function" || v === undefined || (typeof v === "number" && !Number.isFinite(v))) return path;
    if (v !== null && typeof v === "object") {
      if (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype) return path;
      for (const [k, x] of Object.entries(v)) {
        const bad = walk(x, `${path}.${k}`);
        if (bad) return bad;
      }
    }
    return null;
  };
  check("P1 it holds no function, undefined, NaN or Infinity, and nothing that is not a plain object or array", walk(snap) === null, String(walk(snap)));
  check("P1 a defeated creature is left out, a live one is kept with its spawn index", snap.creatures.length === 2 && snap.creatures[0][0] === 0 && snap.creatures[1][0] === 2);
  check("P1 every live list is in it", snap.whelps.length === 2 && snap.minions.length === 1 && snap.bodies.length === 1 && snap.shots.length === 3 && snap.drops.length === 1 && snap.notice === "Saved");
  check("P1 positions are whole pixels and other numbers are rounded", snap.whelps[0][1] === 100 && snap.whelps[0][2] === 201 && snap.whelps[0][17] === 1.2 && snap.whelps[0][18] === 46 && snap.creatures[0][2] === 51 && snap.minions[0][5] === 8.9 && snap.trial?.sec === 12.3);
  const back = readWhelp(snap.whelps[0]);
  check("P1 a whelp row reads back as the whelp it was, its aim within a degree", back.seat === 0 && back.x === 100 && back.face === "down" && back.sex === "female" && back.clan === "ember" && back.color === 0x33aaff && back.down === false && back.ready === true && back.fx === FX_POISON && back.hp === 18 && back.level === 3 && back.worn.length === GEAR_LAYER_ORDER.length && Math.abs(back.aimX - 0.70711) < 0.02 && Math.abs(back.aimY + 0.70711) < 0.02 && Math.abs(back.charge - 0.46) < 0.01);
  check("P1 a direction is whole degrees and comes back as a unit vector", angleDeg(1, 0) === 0 && angleDeg(0, 1) === 90 && angleDeg(-1, 0) === 180 && angleDeg(0, -1) === 270 && angleDeg(0, 0) === 0 && Math.abs(Math.hypot(dirOf(123).x, dirOf(123).y) - 1) < 1e-9);
  check("P1 the tick and the phase and the map's name are in it, and the map's tiles are not", snap.tick === 7 && snap.phase === "trial" && snap.map === "Training ground" && !JSON.stringify(snap).includes("obstacles"));
  const noTrial = buildSnapshot(world({ trial: null, notice: null }), 1, []);
  check("P1 no Trial and no notice are null", noTrial.trial === null && noTrial.notice === null);
  check("P1 a long notice is cut", buildSnapshot(world({ notice: "x".repeat(500) }), 1, []).notice!.length === 64);
  check("P1 the builder reads the world and does not change it", (() => { const w = world(); const before = JSON.stringify(w); buildSnapshot(w, 1, []); return JSON.stringify(w) === before; })());
  check("P1 effect bits are read from the effects a whelp or creature holds", effectBits({ poison: {}, haste: {} }) === (FX_POISON | 8) && effectBits(undefined) === 0 && effectBits({}) === 0);
}

// ---- REQ-SNAP-2: the events ----
{
  const log = new EventLog();
  log.add(EVENT_SWING, 1.4, 2, 3, 4, 40, 0);
  log.add(EVENT_FLASH_CREATURE, 3);
  log.add(EVENT_FLASH_WHELP, 1, 0xff0000);
  log.add(EVENT_BURST, 9, 9, 60, -1);
  const taken = log.take();
  check("E2 events are listed by kind, with whole numbers, and no tick of their own", taken.length === 4 && JSON.stringify(taken[0]) === JSON.stringify([EVENT_SWING, 1, 2, 3, 4, 40, 0]) && JSON.stringify(taken[1]) === JSON.stringify([EVENT_FLASH_CREATURE, 3]));
  check("E2 they are cleared after a take", log.take().length === 0);
  for (let i = 0; i < 40; i++) log.add(EVENT_FLASH_CREATURE, i);
  const capped = log.take();
  check("E2 at most 16 are kept, the newest", capped.length === MAX_EVENTS && capped[MAX_EVENTS - 1][1] === 39 && capped[0][1] === 24);
  check("E2 a snapshot carries them, and the checker accepts them", parseSnapshot(JSON.parse(JSON.stringify(buildSnapshot(world(), 2, taken)))) !== null);
}

// ---- REQ-SNAP-6: the joiner's checker ----
{
  const good = JSON.parse(JSON.stringify(buildSnapshot(world(), 9, [[EVENT_SWING, 1, 2, 3, 4, 40, 0], [EVENT_BURST, 1, 2, 3, 4]])));
  const parsed = parseSnapshot(good);
  check("K6 a good snapshot is accepted and read back unchanged", parsed !== null && JSON.stringify(parsed) === JSON.stringify(good));
  check("K6 a null worn slot survives", (parsed!.whelps[0][20] as (string | null)[])[1] === null && typeof (parsed!.whelps[0][20] as (string | null)[])[0] === "string");
  const mutate = (f: (s: Record<string, any>) => void): unknown => {
    const c = JSON.parse(JSON.stringify(good));
    f(c);
    return c;
  };
  const bad: [string, unknown][] = [
    ["null", null], ["a number", 4], ["an array", []], ["no tick", mutate((s) => delete s.tick)], ["a negative tick", mutate((s) => (s.tick = -1))], ["a fractional tick", mutate((s) => (s.tick = 1.5))],
    ["a string tick", mutate((s) => (s.tick = "9"))], ["a huge tick", mutate((s) => (s.tick = 2 ** 40))], ["no phase", mutate((s) => delete s.phase)], ["a long phase", mutate((s) => (s.phase = "x".repeat(200)))],
    ["whelps not a list", mutate((s) => (s.whelps = {}))], ["five whelps", mutate((s) => (s.whelps = Array(5).fill(s.whelps[0])))], ["a whelp seat 9", mutate((s) => (s.whelps[0][0] = 9))],
    ["a whelp x null", mutate((s) => (s.whelps[0][1] = null))], ["a whelp with a string hp", mutate((s) => (s.whelps[0][10] = "18"))], ["a whelp huge x", mutate((s) => (s.whelps[0][1] = 1e12))],
    ["a whelp fractional x", mutate((s) => (s.whelps[0][1] = 1.5))], ["a whelp bad aim", mutate((s) => (s.whelps[0][3] = 360))], ["a whelp bad fx", mutate((s) => (s.whelps[0][16] = 99))],
    ["a whelp down 2", mutate((s) => (s.whelps[0][6] = 2))], ["a whelp colour too big", mutate((s) => (s.whelps[0][8] = 2 ** 30))], ["a whelp charge 101", mutate((s) => (s.whelps[0][18] = 101))],
    ["a whelp worn too long", mutate((s) => (s.whelps[0][20] = Array(20).fill("a")))], ["a whelp worn number", mutate((s) => (s.whelps[0][20][0] = 5))], ["a whelp worn missing", mutate((s) => s.whelps[0].pop())],
    ["a whelp row too long", mutate((s) => s.whelps[0].push(1))], ["a whelp as an object", mutate((s) => (s.whelps[0] = { seat: 0 }))],
    ["too many creatures", mutate((s) => (s.creatures = Array(MAX_CREATURES + 1).fill(s.creatures[0])))], ["a creature with a short row", mutate((s) => (s.creatures[0] = [1, "a"]))],
    ["a creature with a long row", mutate((s) => (s.creatures[0] = [...s.creatures[0], 1]))], ["a creature type not a string", mutate((s) => (s.creatures[0][1] = 3))],
    ["a creature fractional index", mutate((s) => (s.creatures[0][0] = 0.5))], ["engaged 2", mutate((s) => (s.creatures[0][6] = 2))],
    ["too many minions", mutate((s) => (s.minions = Array(MAX_MINIONS + 1).fill(s.minions[0])))], ["too many bodies", mutate((s) => (s.bodies = Array(MAX_BODIES + 1).fill(s.bodies[0])))],
    ["too many shots", mutate((s) => (s.shots = Array(MAX_SHOTS + 1).fill(s.shots[0])))], ["a shot of an unknown kind", mutate((s) => (s.shots[0][0] = 9))],
    ["too many drops", mutate((s) => (s.drops = Array(MAX_DROPS + 1).fill(s.drops[0])))], ["a drop count as string", mutate((s) => (s.drops[0][3] = "2"))],
    ["too many events", mutate((s) => (s.events = Array(MAX_EVENTS + 1).fill(s.events[0])))], ["an event of an unknown kind", mutate((s) => (s.events[0][0] = 99))],
    ["an event of the wrong length", mutate((s) => (s.events[0] = [EVENT_FLASH_CREATURE, 1, 2]))], ["an event with a string", mutate((s) => (s.events[0][2] = "x"))],
    ["an empty event", mutate((s) => (s.events[0] = []))], ["a shot with a direction of 400", mutate((s) => (s.shots[0][3] = 400))],
    ["a trial not an object", mutate((s) => (s.trial = 4))], ["a trial with a bad sec", mutate((s) => (s.trial.sec = -4))], ["a trial boss a number", mutate((s) => (s.trial.boss = 1))],
    ["a notice a number", mutate((s) => (s.notice = 5))], ["a long notice", mutate((s) => (s.notice = "n".repeat(200)))], ["an unknown trial missing", mutate((s) => delete s.trial)],
  ];
  const failed = bad.filter(([, v]) => parseSnapshot(v) !== null).map(([n]) => n);
  check("K6 every malformed snapshot is refused", failed.length === 0, failed.join("; "));
  check("K6 the checker never throws on anything", (() => { try { [undefined, "x", () => 1, Symbol("s") as unknown, { tick: {} }, { __proto__: null }, new Date(), { whelps: [[]] }].forEach((v) => parseSnapshot(v)); return true; } catch { return false; } })());
  const extra = JSON.parse(JSON.stringify(good));
  extra.admin = true;
  extra.whelps[0].evil = "x";
  const clean = parseSnapshot(extra)!;
  check("K6 only the known fields are kept, whatever else is sent", !("admin" in clean) && !("evil" in clean.whelps[0]));
  const keeper = new SnapshotKeeper();
  check("K6 a snapshot message is kept", keeper.receive(snapshotMessage(good), 1000) && keeper.count === 1 && keeper.latest?.tick === 9);
  check("K6 an older or equal tick is not kept", !keeper.receive(snapshotMessage({ ...good, tick: 9 }), 1100) && !keeper.receive(snapshotMessage({ ...good, tick: 3 }), 1100) && keeper.count === 1);
  check("K6 a newer tick is kept", keeper.receive(snapshotMessage({ ...good, tick: 10 }), 1200) && keeper.latest?.tick === 10 && keeper.count === 2);
  check("K6 a message that is not a snapshot, or a bad one, changes nothing", !keeper.receive({ kind: "lobby" }, 1) && !keeper.receive(null, 1) && !keeper.receive({ kind: "snapshot", snapshot: { tick: 99 } }, 1) && keeper.latest?.tick === 10 && keeper.count === 2);
  check("K6 the age of the last one is known, and nothing before the first", keeper.ageMs(1500) === 300 && new SnapshotKeeper().ageMs(5) === null);
  keeper.reset();
  check("K6 reset forgets everything", keeper.latest === null && keeper.count === 0);
}

// ---- REQ-SNAP-3: the size, over every map ----
{
  const maps = [ACADEMY, ...TRIALS.map((t) => t.map)];
  const bossOf = (t: (typeof TRIALS)[number]) => (t.boss ? [t.boss] : []);
  let largest = { name: "", bytes: 0 };
  const rows: string[] = [];
  const items = [ACADEMY, ...TRIALS].map((m) => ("map" in m ? { map: m.map, extra: bossOf(m) } : { map: m, extra: [] }));
  for (const { map, extra } of items) {
    const spawns = [...map.creatureSpawns, ...extra];
    const w = world({
      map: map.name,
      whelps: [0, 1, 2, 3].map((s) => whelp(s, { fx: 15 })),
      creatures: spawns.map((s, i) => ({ i, type: s.type, x: 1234.56, y: 987.65, hp: 100, fx: 15, engaged: true, defeated: false })),
      minions: Array.from({ length: 12 }, () => ({ type: "skeleton_warrior", x: 1234.5, y: 987.6, hp: 12, maxHp: 12, leftSec: 12.3 })),
      bodies: Array.from({ length: 16 }, () => ({ type: "skeleton_warrior", x: 1234.5, y: 987.6, leftSec: 12.3 })),
      shots: Array.from({ length: 24 }, (_, i) => ({ kind: i % 3, x: 1234.5, y: 987.6, dx: -0.71, dy: -0.71 })),
      drops: Array.from({ length: 16 }, () => ({ col: 12, row: 14, item: "iron_item_0", count: 12, owner: 3 })),
      notice: "x".repeat(64),
    });
    const events: number[][] = Array.from({ length: MAX_EVENTS }, () => [EVENT_SWING, 1235, 988, 1235, 988, 49, 30]);
    const built = buildSnapshot(w, 999999, events);
    const bytes = size(built);
    const wire = JSON.stringify({ type: "message", seat: "all", payload: snapshotMessage(built) }).length;
    if (wire > 4096) {
      check(`Z3 the whole frame for ${map.name} is under the relay's 4096 bytes`, false, `${wire} bytes`);
    }
    if (map.name === "blob swarm") {
      const parts = Object.entries(built).map(([k, v]) => `${k} ${JSON.stringify(v).length}`);
      console.log(`sections of ${map.name}: ${parts.join(", ")}`);
    }
    rows.push(`${map.name}: ${spawns.length} creatures, ${bytes} bytes`);
    if (bytes > largest.bytes) {
      largest = { name: map.name, bytes };
    }
  }
  console.log(rows.join("\n"));
  check(`Z3 the largest world fits in the budget of ${SNAPSHOT_BUDGET_BYTES} bytes`, largest.bytes <= SNAPSHOT_BUDGET_BYTES, `${largest.name}: ${largest.bytes} bytes`);
  const empty = size(buildSnapshot(world({ whelps: [whelp(0)], creatures: [], minions: [], bodies: [], shots: [], drops: [], notice: null }), 1, []));
  console.log(`one whelp and nothing else: ${empty} bytes`);
  const typical = size(buildSnapshot(world({ whelps: [whelp(0), whelp(1)] }), 123456, [[EVENT_SWING, 1235, 988, 1235, 988, 49, 0], [EVENT_FLASH_CREATURE, 2]]));
  console.log(`two whelps, three creatures and a few of the rest: ${typical} bytes`);
  check("Z3 the budget is under the relay's message limit with the host's frame around it", SNAPSHOT_BUDGET_BYTES + 256 <= 4096);
  const frame = JSON.stringify({ type: "message", seat: "all", payload: snapshotMessage(buildSnapshot(world(), 999999, [])) });
  check("Z3 the frame the host sends is the snapshot message and under 100 bytes of wrapper", frame.length - size(buildSnapshot(world(), 999999, [])) < 100);
}

// ---- the host never sends more than the budget ----
{
  const crowd = world({
    whelps: [0, 1, 2, 3].map((s) => whelp(s, { fx: 15 })),
    creatures: Array.from({ length: 200 }, (_, i) => ({ i, type: "skeleton_warrior", x: 1234.5, y: 987.6, hp: 100, fx: 15, engaged: true, defeated: false })),
    minions: Array.from({ length: 60 }, () => ({ type: "skeleton_warrior", x: 1234.5, y: 987.6, hp: 12, maxHp: 12, leftSec: 12.3 })),
    bodies: Array.from({ length: 80 }, () => ({ type: "skeleton_warrior", x: 1234.5, y: 987.6, leftSec: 12.3 })),
    shots: Array.from({ length: 90 }, (_, i) => ({ kind: i % 3, x: 1234.5, y: 987.6, dx: -0.71, dy: -0.71 })),
    drops: Array.from({ length: 70 }, () => ({ col: 12, row: 14, item: "iron_item_0", count: 12, owner: 3 })),
  });
  const huge = buildSnapshot(crowd, 999999, Array.from({ length: 16 }, () => [EVENT_SWING, 1235, 988, 1235, 988, 49, 30]));
  const fitted = fitSnapshot(huge);
  check("F3 a crowded world over the budget is cut down to fit it", size(huge) > SNAPSHOT_BUDGET_BYTES && size(fitted) <= SNAPSHOT_BUDGET_BYTES, `${size(huge)} bytes to ${size(fitted)}`);
  check("F3 the whelps and the header are never cut, and what is kept is a valid snapshot", fitted.whelps.length === 4 && fitted.tick === 999999 && parseSnapshot(JSON.parse(JSON.stringify(fitted))) !== null);
  check("F3 the events go first, the creatures last", fitted.events.length === 0 && fitted.creatures.length > 0);
  const small = buildSnapshot(world(), 1, []);
  check("F3 a snapshot within the budget is sent whole", JSON.stringify(fitSnapshot(small)) === JSON.stringify(small));
  check("F3 even the tightest budget keeps the whelps", fitSnapshot(huge, 100).whelps.length === 4);
}

// ---- numbers the game really reaches ----
{
  const big = buildSnapshot(world({ whelps: [whelp(0, { xp: 9_999_999, gold: 250000, hp: -3, maxHp: 400000 })], drops: [{ col: 1, row: 2, item: "potion", count: 3, owner: -1 }], creatures: [{ i: 0, type: "goblin", x: 5, y: 6, hp: -2, fx: 0, engaged: false, defeated: false }], minions: [{ type: "skeleton", x: 1, y: 2, hp: -1, maxHp: 5, leftSec: 3 }] }), 4, []);
  const back = parseSnapshot(JSON.parse(JSON.stringify(big)));
  check("G6 large XP and gold, and a hit point below zero, are sent and accepted", back !== null && readWhelp(back.whelps[0]).xp === 9_999_999 && readWhelp(back.whelps[0]).gold === 250000 && readWhelp(back.whelps[0]).hp === 0);
  check("G6 a drop with no owner is accepted", back !== null && back.drops[0][4] === -1);
  const ev = (e: number[]) => parseSnapshot(JSON.parse(JSON.stringify({ ...buildSnapshot(world(), 1, []), events: [e] }))) !== null;
  check("G6 an event is checked by its kind: a seat, an index, a radius and a colour the drawing could use", ev([EVENT_FLASH_WHELP, 3, 0xff0000]) && ev([EVENT_FLASH_CREATURE, 1023]) && ev([EVENT_BURST, 5, 5, 300, -1]) && ev([EVENT_SWING, 1, 2, 3, 4, 40, 30]));
  check("G6 an event with a seat of 99, an index of a billion, a huge or negative radius, a fractional number or a bad colour is refused", [[EVENT_FLASH_WHELP, 99, 0], [EVENT_FLASH_WHELP, 1, 2 ** 30], [EVENT_FLASH_CREATURE, 1e9], [EVENT_FLASH_CREATURE, -1], [EVENT_BURST, 5, 5, 2e9, -1], [EVENT_BURST, 5, 5, -4, -1], [EVENT_BURST, 5, 5, 10, -2], [EVENT_SWING, 1.5, 2, 3, 4, 40, 30], [EVENT_SWING, 1, 2, 3, 4, 9999, 30], [EVENT_SWING, 1, 2, 3, 4, 40, 400]].every((e) => !ev(e)));
}

// ---- over the real relay: a host with two joiners ----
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
host.start();
host.host(1);
await until(() => host.state.phase === "hosting");
const keepers = [new SnapshotKeeper(), new SnapshotKeeper()];
const joiners = [make(), make()];
const other: unknown[] = [];
joiners.forEach((j, i) => {
  j.onForward = (from, _to, payload) => {
    if (from === null) {
      keepers[i].receive(payload, performance.now());
      other.push(payload);
    }
  };
  j.start();
});
joiners[0].join(host.state.id!, 1);
await until(() => joiners[0].state.phase === "joined");
joiners[1].join(host.state.id!, 1);
await until(() => joiners[1].state.phase === "joined" && host.state.joiners.length === 2);

const handed = host.sendToAll(snapshotMessage(buildSnapshot(world(), 1, [])));
check("N5 sendToAll says whether it was handed to the connection", handed === true && make().sendToAll({ kind: "x" }) === false);
check("N5 one broadcast reaches each joiner once, whatever seats it holds", await until(() => keepers[0].count === 1 && keepers[1].count === 1) && other.length === 2, `${other.length} received`);
check("N5 what a joiner keeps is what the host built", JSON.stringify(keepers[0].latest) === JSON.stringify(buildSnapshot(world(), 1, [])));

let sent = 0;
const t0 = Date.now();
while (Date.now() - t0 < 2500) {
  sent++;
  host.sendToAll(snapshotMessage(buildSnapshot(world(), 1 + sent, [])));
  await sleep(SNAPSHOT_SEND_MS);
}
check("N5 a host with two joiners sends at the snapshot rate for seconds and is not dropped", host.state.phase === "hosting" && joiners.every((j) => j.state.phase === "joined") && sent >= 40, `${sent} snapshots`);
check("N5 and every joiner kept the stream", await until(() => keepers.every((k) => k.latest?.tick === 1 + sent)) && keepers.every((k) => k.count > sent / 2), keepers.map((k) => k.count).join(","));
const a = make();
a.start();
a.join(host.state.id!, 1);
await until(() => a.state.phase === "joined");
const lateKeeper = new SnapshotKeeper();
a.onForward = (from, _to, payload) => {
  if (from === null) {
    lateKeeper.receive(payload, performance.now());
  }
};
host.sendToAll(snapshotMessage(buildSnapshot(world(), 5000, [])));
check("N5 a joiner that arrives late has the next snapshot as its first", await until(() => lateKeeper.count === 1 && lateKeeper.latest?.tick === 5000));
check("N5 a joiner cannot broadcast: its message reaches only the host", (() => { const before = other.length; joiners[0].sendToHost({ kind: "snapshot", snapshot: buildSnapshot(world(), 99999, []) }); return other.length === before; })());
await sleep(150);
check("N5 and the other joiners did not receive it", keepers[1].latest?.tick !== 99999 && lateKeeper.latest?.tick !== 99999 && keepers[0].latest?.tick !== 99999);
const lone = make();
lone.start();
lone.host(2);
await until(() => lone.state.phase === "hosting");
lone.sendToAll(snapshotMessage(buildSnapshot(world(), 1, [])));
await sleep(100);
check("N5 a host with no joiner is not told off for a broadcast", lone.state.phase === "hosting");

// ---- REQ-SNAP-7: the reference ----
{
  const doc = readFileSync(resolve("references/documents/network-messages.md"), "utf8");
  check("D7 the snapshot message and the broadcast are in the reference", SNAPSHOT_MESSAGE_DOCS.every((m) => doc.includes(m.kind)) && doc.includes('"all"'));
  check("D7 the committed reference is what the generator writes", doc === renderRelayDoc());
}
relay.close?.();
if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("snapshot: all checks passed");
process.exit(0);
