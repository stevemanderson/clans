// Checks for drawing the host's world (Network play 04b, REQ-DRAW-1 to 5): smoothing, the draw plan and what it does with names it does not know, the
// party map in the start message, and the controls pump.
import { SNAPSHOT_SEND_MS } from "../src/config/net";
import { ACADEMY } from "../src/config/maps";
import { TRIALS } from "../src/config/trials";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { ITEMS, ITEM_TYPES } from "../src/config/items";
import { CLANS } from "../src/config/clans";
import { WHELP_COLORS } from "../src/config/players";
import { GEAR_LAYER_ORDER } from "../src/config/equipment";
import { BLEND_JUMP_PX, blendFraction, blendPoint } from "../src/state/blend";
import { EVENT_MAX_PX, planFrame, type Held } from "../src/state/drawPlan";
import { buildSnapshot, snapshotMessage, SnapshotKeeper, EVENT_BURST, EVENT_FLASH_CREATURE, SHOT_ENEMY, SHOT_FIREBALL, SHOT_WHELP, type SnapWhelp, type WorldView } from "../src/state/snapshot";
import { clanById, enemyById, facingOf, itemById, mapByName, plainText, trialById } from "../src/state/worldNames";
import { startedParty } from "../src/state/remoteSeat";
import { ControlsPump } from "../src/net/controlsPump";
import { CONTROLS_SEND_MS } from "../src/config/net";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) {
    failures++;
  }
}
const near = (a: number, b: number, eps = 0.5) => Math.abs(a - b) <= eps;

// ---- REQ-DRAW-4: smoothing ----
{
  check("B4 the blend starts at 0 as the newer snapshot arrives and reaches 1 one interval later", blendFraction(1000, 1050, 1050) === 0 && near(blendFraction(1000, 1050, 1075), 0.5, 1e-9) && blendFraction(1000, 1050, 1100) === 1);
  check("B4 it is held at 1 when no newer snapshot comes, and 0 before the newer one arrived", blendFraction(1000, 1050, 5000) === 1 && blendFraction(1000, 1050, 900) === 0);
  check("B4 a very short interval is held to half the send time, so a burst does not snap", near(blendFraction(1000, 1001, 1001 + SNAPSHOT_SEND_MS / 4), 0.5, 1e-9));
  check("B4 a very long interval is held, so a stall does not crawl", near(blendFraction(0, 100000, 100000 + SNAPSHOT_SEND_MS * 2), 0.5, 1e-9));
  const mid = blendPoint({ x: 0, y: 0 }, { x: 10, y: 20 }, 0.5);
  check("B4 a point is blended between the two", mid.x === 5 && mid.y === 10 && blendPoint({ x: 1, y: 1 }, { x: 9, y: 9 }, 0).x === 1 && blendPoint({ x: 1, y: 1 }, { x: 9, y: 9 }, 1).x === 9);
  const far = blendPoint({ x: 0, y: 0 }, { x: BLEND_JUMP_PX + 10, y: 0 }, 0.3);
  check("B4 a jump past the distance is not blended", far.x === BLEND_JUMP_PX + 10);
  check("B4 a move just inside the distance is", blendPoint({ x: 0, y: 0 }, { x: BLEND_JUMP_PX - 1, y: 0 }, 0.5).x === (BLEND_JUMP_PX - 1) / 2);
}

// ---- the plan ----
const clan = CLANS[0].id;
const enemy = ENEMY_TYPES[0].id;
const item = ITEMS[0].id;
// An item that fits the first slot.
const FEET_ITEM = ITEMS.find((i) => ITEM_TYPES.find((t) => t.id === i.type)?.slots.includes(GEAR_LAYER_ORDER[0]))!.id;
const whelp = (seat: number, over: Partial<SnapWhelp> = {}): SnapWhelp => ({
  seat, x: 100, y: 200, aimX: 1, aimY: 0, face: "down", frame: 1, down: false, clan, color: WHELP_COLORS[1], sex: "female", worn: GEAR_LAYER_ORDER.map((slot, i) => (i === 0 ? FEET_ITEM : null)),
  hp: 10, maxHp: 20, xp: 5, level: 2, unspent: 0, gold: 7, fx: 0, cooldown: 0, charge: 0, ready: false, ...over,
});
function world(over: Partial<WorldView> = {}): WorldView {
  return {
    map: ACADEMY.name, phase: "academy", trial: null, whelps: [whelp(0), whelp(1, { x: 300 })],
    creatures: [{ i: 0, type: enemy, x: 50, y: 60, hp: 7, fx: 0, engaged: true, defeated: false }],
    minions: [{ type: enemy, x: 10, y: 11, hp: 4, maxHp: 6, leftSec: 8 }], bodies: [{ type: enemy, x: 70, y: 80, leftSec: 5 }],
    shots: [{ kind: SHOT_WHELP, x: 1, y: 2, dx: 1, dy: 0 }, { kind: SHOT_ENEMY, x: 3, y: 4, dx: 0, dy: 1 }, { kind: SHOT_FIREBALL, x: 5, y: 6, dx: -1, dy: 0 }],
    drops: [{ col: 2, row: 3, item, count: 2, owner: 0 }], notice: "Saved", ...over,
  };
}
const held = (w: WorldView, tick: number, atMs: number, events: number[][] = []): Held => JSON.parse(JSON.stringify({ snapshot: buildSnapshot(w, tick, events), atMs }));

{
  const plan = planFrame(null, held(world(), 5, 1000, [[EVENT_BURST, 1, 2, 3, -1]]), 1000)!;
  check("D1 a plan holds every list the snapshot holds, resolved against the game's tables", plan.map === ACADEMY && plan.whelps.length === 2 && plan.creatures.length === 1 && plan.minions.length === 1 && plan.bodies.length === 1 && plan.shots.length === 3 && plan.drops.length === 1);
  check("D1 a whelp has its clan, its worn items as items and its aim as a direction", plan.whelps[0].wornItems[0]?.id === FEET_ITEM && plan.whelps[0].wornItems[1] === null && near(plan.whelps[0].aimX, 1, 0.02) && plan.whelps[0].face === "down");
  check("D1 a creature has its type as the game's own type", plan.creatures[0].type === ENEMY_TYPES[0] && plan.creatures[0].engaged === true && plan.minions[0].type === ENEMY_TYPES[0]);
  check("D1 shots have a unit direction", plan.shots.every((s) => near(Math.hypot(s.dx, s.dy), 1, 1e-9)) && near(plan.shots[2].dx, -1, 1e-9));
  check("D1 the tick, phase, events and notice come through", plan.tick === 5 && plan.phase === "academy" && plan.events.length === 1 && plan.notice === "Saved" && plan.trial === null);
  const trial = TRIALS[0];
  const t = planFrame(null, held(world({ map: trial.map.name, phase: "trial", trial: { id: trial.id, sec: 12.3, defeated: 2, boss: null } }), 6, 1000), 1000)!;
  check("D1 a Trial comes through with its definition", t.trial?.def === trial && t.trial.defeated === 2 && t.map === trial.map);
}

// ---- REQ-DRAW-1: names the host sends that this game does not know ----
{
  const none = (w: WorldView) => planFrame(null, held(w, 1, 0), 0);
  check("U1 a map this game does not have gives no plan", none(world({ map: "nowhere" })) === null && none(world({ map: "constructor" })) === null && none(world({ map: "__proto__" })) === null);
  const odd = none(world({
    whelps: [whelp(0, { clan: "constructor" }), whelp(1, { face: "__proto__", worn: ["toString", "nothing", null, null, null, null] }), whelp(2)],
    creatures: [{ i: 0, type: "__proto__", x: 1, y: 1, hp: 1, fx: 0, engaged: false, defeated: false }, { i: 1, type: "constructor", x: 1, y: 1, hp: 1, fx: 0, engaged: false, defeated: false }, { i: 2, type: enemy, x: 1, y: 1, hp: 1, fx: 0, engaged: false, defeated: false }],
    minions: [{ type: "hasOwnProperty", x: 1, y: 1, hp: 1, maxHp: 1, leftSec: 1 }], bodies: [{ type: "valueOf", x: 1, y: 1, leftSec: 1 }],
    drops: [{ col: 1, row: 1, item: "toString", count: 1, owner: 0 }, { col: 999, row: 1, item, count: 1, owner: 0 }, { col: 1, row: 999, item, count: 1, owner: 0 }],
    trial: { id: "constructor", sec: 1, defeated: 0, boss: null },
  }))!;
  check("U1 a whelp of an unknown clan is left out", odd.whelps.map((w) => w.seat).join() === "1,2");
  check("U1 an unknown facing becomes down, and an unknown item is an empty slot", odd.whelps[0].face === "down" && odd.whelps[0].wornItems.every((i) => i === null));
  check("U1 a creature, minion or body of an unknown type is left out", odd.creatures.length === 1 && odd.creatures[0].i === 2 && odd.minions.length === 0 && odd.bodies.length === 0);
  check("U1 a drop of an unknown item, or off the map, is left out", odd.drops.length === 0);
  check("U1 an unknown Trial is no Trial", odd.trial === null);
  const dup = planFrame(null, held(world({ whelps: [whelp(0), whelp(0, { x: 999 })], creatures: [{ i: 4, type: enemy, x: 1, y: 1, hp: 1, fx: 0, engaged: false, defeated: false }, { i: 4, type: enemy, x: 9, y: 9, hp: 1, fx: 0, engaged: false, defeated: false }] }), 1, 0), 0)!;
  check("U1 a seat or a creature index given twice is read once, the first", dup.whelps.length === 1 && dup.whelps[0].x === 100 && dup.creatures.length === 1 && dup.creatures[0].x === 1);
  check("U1 the lookups never find a name on the prototype", [mapByName, trialById, enemyById, itemById, clanById].every((f) => ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"].every((k) => f(k) === null)) && facingOf("constructor") === "down" && facingOf("left") === "left");
  check("U1 a notice is drawn as printable text only", plainText("a\u0000\u001b‮bé\n c") === "ab c" && planFrame(null, held(world({ notice: "x\u0007y" }), 1, 0), 0)!.notice === "xy");
}

// ---- the audit's cases ----
{
  const plan = (w: WorldView) => planFrame(null, held(w, 1, 0), 0)!;
  check("A1 a snapshot with no whelps plans with none", plan(world({ whelps: [] })).whelps.length === 0);
  check("A2 a whelp of a colour that is not a join colour is left out", plan(world({ whelps: [whelp(0, { color: 0x123456 }), whelp(1)] })).whelps.map((w) => w.seat).join() === "1");
  const other = ITEMS.find((i) => i.id !== item && ITEM_TYPES.find((t) => t.id === i.type)?.slots.length === 0);
  const piece = ITEMS.find((i) => (ITEM_TYPES.find((t) => t.id === i.type)?.slots.length ?? 0) > 0)!;
  const slot = ITEM_TYPES.find((t) => t.id === piece.type)!.slots[0];
  const at = GEAR_LAYER_ORDER.indexOf(slot);
  const right = GEAR_LAYER_ORDER.map((_, i) => (i === at ? piece.id : null));
  const wrong = GEAR_LAYER_ORDER.map((_, i) => (i === (at + 1) % GEAR_LAYER_ORDER.length ? piece.id : null));
  check("A2 an item is worn only in a slot its type fills", plan(world({ whelps: [whelp(0, { worn: right })] })).whelps[0].wornItems[at] === piece && plan(world({ whelps: [whelp(0, { worn: wrong })] })).whelps[0].wornItems.every((i) => i === null) && (other === undefined || plan(world({ whelps: [whelp(0, { worn: GEAR_LAYER_ORDER.map(() => other.id) })] })).whelps[0].wornItems.every((i) => i === null)));
  const big = plan(world({ creatures: [{ i: 0, type: enemy, x: 1, y: 1, hp: 2000000, fx: 0, engaged: false, defeated: false }], minions: [{ type: enemy, x: 1, y: 1, hp: 99999, maxHp: 99999, leftSec: 1 }] }));
  check("A5 a creature's or minion's hp is held to its type's maximum", big.creatures[0].hp === ENEMY_TYPES[0].maxHp && big.minions[0].hp === ENEMY_TYPES[0].maxHp && big.minions[0].maxHp === ENEMY_TYPES[0].maxHp);
  const ev = plan(world()) && planFrame(null, held(world(), 1, 0, [[EVENT_BURST, 1, 2, 5000, -1]]), 0)!.events[0];
  check("A6 a burst's radius is held to a drawable size", ev[3] === EVENT_MAX_PX);
  check("A8 an empty notice is no notice", plan(world({ notice: "" })).notice === null && plan(world({ notice: "\u0001" })).notice === null);
}

// ---- REQ-DRAW-4: the plan is smoothed ----
{
  const a = held(world({ whelps: [whelp(0, { x: 100 })], creatures: [{ i: 0, type: enemy, x: 50, y: 60, hp: 7, fx: 0, engaged: false, defeated: false }] }), 1, 1000);
  const b = held(world({ whelps: [whelp(0, { x: 120 })], creatures: [{ i: 0, type: enemy, x: 70, y: 60, hp: 7, fx: 0, engaged: false, defeated: false }] }), 2, 1050);
  const at = (now: number) => planFrame(a, b, now)!;
  check("S4 at the arrival of the newer snapshot a whelp and a creature are where the older one had them", at(1050).whelps[0].x === 100 && at(1050).creatures[0].x === 50);
  check("S4 halfway through they are halfway", at(1075).whelps[0].x === 110 && at(1075).creatures[0].x === 60);
  check("S4 one interval later, and after, they are where the newer one has them", at(1100).whelps[0].x === 120 && at(9000).whelps[0].x === 120 && at(9000).creatures[0].x === 70);
  const c = held(world({ whelps: [whelp(0, { x: 120 }), whelp(1, { x: 500 })], creatures: [{ i: 5, type: enemy, x: 9, y: 9, hp: 1, fx: 0, engaged: false, defeated: false }] }), 2, 1050);
  const p = planFrame(a, c, 1050)!;
  check("S4 a whelp or a creature the older snapshot did not have is drawn where it is", p.whelps[1].x === 500 && p.creatures[0].x === 9);
  const far = held(world({ whelps: [whelp(0, { x: 100 + BLEND_JUMP_PX * 3 })] }), 2, 1050);
  check("S4 a respawn is not blended", planFrame(a, far, 1050)!.whelps[0].x === 100 + BLEND_JUMP_PX * 3);
  check("S4 with no older snapshot everything is where it is", planFrame(null, b, 1000)!.whelps[0].x === 120);
}

// ---- the start message's party ----
{
  check("P5 a party map is read", JSON.stringify(startedParty({ kind: "started", party: [-1, 1, 2] })) === "[-1,1,2]");
  check("P5 a bad or missing one is null", [null, {}, { party: 3 }, { party: [] }, { party: [4] }, { party: [-2] }, { party: [1.5] }, { party: ["1"] }, { party: [0, 1, 2, 3, 0] }, { party: [NaN] }].every((p) => startedParty(p) === null));
}

// ---- the controls pump ----
{
  const sent: { frames: { index: number; move: number[]; pressed: string[] }[] }[] = [];
  const pump = new ControlsPump();
  const frames: Record<string, { move: { x: number; y: number }; stickAim: null; down: Set<string>; pressed: Set<string> }> = {
    pad: { move: { x: 1, y: 0 }, stickAim: null, down: new Set(["attack"]), pressed: new Set(["attack", "menu"]) },
    key: { move: { x: 0, y: 1 }, stickAim: null, down: new Set(), pressed: new Set(["skill"]) },
  };
  const send = (m: object) => sent.push(m as never);
  const step = (claims: (string | null)[], live: (i: number) => boolean, at: number) => pump.step(send, claims, live, (d) => frames[d] ?? null, at);
  check("M2 a first step sends one message with a frame for each claimed seat that is live", step(["pad", "key"], () => true, 1000) && sent.length === 1 && sent[0].frames.length === 2);
  check("M2 the presses of a seat are in its frame, and only the gameplay buttons", sent[0].frames[0].pressed.join() === "attack" && sent[0].frames[1].pressed.join() === "skill");
  check("M2 within the send time nothing is sent, but presses are kept", !step(["pad", "key"], () => true, 1000 + CONTROLS_SEND_MS - 1) && sent.length === 1);
  check("M2 the kept presses go with the next message", step(["pad", "key"], () => true, 1000 + CONTROLS_SEND_MS) && sent.length === 2 && sent[1].frames[0].pressed.join() === "attack");
  check("M2 a seat that is not live, or has no device, sends no frame", step([null, "key"], (i) => i === 1, 5000) && sent[2].frames.length === 1 && sent[2].frames[0].index === 1);
  check("M2 with nothing to send nothing is sent", !step([null, null], () => true, 9000) && !step(["gone"], () => true, 9500) && sent.length === 3);
  check("M2 a message is only the controls: no field but frames and kind", Object.keys(sent[0]).sort().join() === "frames,kind");
}

{
  const k = new SnapshotKeeper();
  const msg = (tick: number, events: number[][]) => snapshotMessage(buildSnapshot(world(), tick, events));
  k.receive(msg(1, [[EVENT_BURST, 1, 2, 3, -1]]), 0);
  k.receive(msg(2, [[EVENT_FLASH_CREATURE, 0]]), 50);
  const got = k.takeEvents();
  check("E3 events of every snapshot received between two frames are kept and played once", got.length === 2 && got[0][0] === EVENT_BURST && got[1][0] === EVENT_FLASH_CREATURE && k.takeEvents().length === 0);
  for (let t = 3; t < 200; t++) {
    k.receive(msg(t, [[EVENT_FLASH_CREATURE, 0]]), t * 50);
  }
  check("E3 unplayed events are capped", k.takeEvents().length <= 64);
  check("A7 a drop on the map is kept", planFrame(null, held(world({ drops: [{ col: 1, row: 1, item, count: 1, owner: 0 }] }), 1, 0), 0)!.drops.length === 1);
}

if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("draw-plan: all checks passed");
