// Checks for the wild creature (PRD 06): spawn checks, roaming, engagement range and contact damage.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { CREATURE_CONTACT_COOLDOWN_SEC, CREATURE_ENGAGE_RANGE_PX, CREATURE_SIZE, CREATURE_SPAWNS } from "../src/config/creature";
import { TRAINING_GROUND_OBSTACLES } from "../src/config/training-ground";
import { TILE_SIZE } from "../src/config/map";
import { TRAINING_GROUND } from "../src/config/trials";
import {
  createCreatureState,
  CreatureEnv,
  creatureHitsObstacle,
  CreatureState,
  stepCreature,
  validateCreatureSpawn,
  validateCreatureSpawns,
} from "../src/state/creature";
import { createBlockedTiles, openTileCentres } from "../src/state/obstacles";
import { mapBounds, Vec2 } from "../src/state/movement";
import { createWhelpStats, takeDamage } from "../src/state/whelpStats";
import { findEnemyType } from "../src/state/enemy-types";

const BLOB = findEnemyType("blob");

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// Returns the error message thrown by fn, or null if it did not throw.
function errorOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

// Small seeded generator, so the roam targets are the same on every run.
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const grid = { cols: TRAINING_GROUND.cols, rows: TRAINING_GROUND.rows };
const whelpSpawn = TRAINING_GROUND.start;
const blockedTiles = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
const roamTiles = openTileCentres(blockedTiles, grid, TILE_SIZE);
const FRAME_SEC = 1 / 60;

// The first creature's spawn point in world pixels, as the scene places it.
const firstSpawn = CREATURE_SPAWNS[0];
const spawnPx: Vec2 = { x: firstSpawn.col * TILE_SIZE + TILE_SIZE / 2, y: firstSpawn.row * TILE_SIZE + TILE_SIZE / 2 };

function makeEnv(rand: () => number): CreatureEnv {
  return {
    bounds: mapBounds(CREATURE_SIZE / 2, grid.cols, grid.rows),
    isBlocked: (c: Vec2) => creatureHitsObstacle(c, blockedTiles),
    blockedTiles,
    pickTarget: () => roamTiles[Math.floor(rand() * roamTiles.length)],
  };
}

// 1. Spawn checks (PRD 06 edge cases).
check(
  "every configured creature spawn passes the startup check",
  errorOf(() => validateCreatureSpawns(CREATURE_SPAWNS, grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) === null,
  errorOf(() => validateCreatureSpawns(CREATURE_SPAWNS, grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) ?? "",
);
check(
  "two creatures on the same spawn tile are refused",
  (errorOf(() => validateCreatureSpawns([firstSpawn, firstSpawn], grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) ?? "").includes(
    "listed twice",
  ),
);
check("there is at least one creature spawn", CREATURE_SPAWNS.length > 0, `count ${CREATURE_SPAWNS.length}`);
check(
  "a creature spawn on the start tile is refused",
  (errorOf(() => validateCreatureSpawn(whelpSpawn, grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) ?? "").includes("the start tile"),
);
const wallTile = TRAINING_GROUND_OBSTACLES[0];
check(
  "a creature spawn inside an obstacle is refused",
  (errorOf(() => validateCreatureSpawn({ col: wallTile.col, row: wallTile.row }, grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) ?? "").includes(
    "on an obstacle",
  ),
);
check(
  "a creature spawn outside the map is refused",
  (errorOf(() => validateCreatureSpawn({ col: grid.cols, row: 0 }, grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) ?? "").includes("outside"),
);
check(
  "a creature spawn error names the map",
  (errorOf(() => validateCreatureSpawn(whelpSpawn, grid, whelpSpawn, blockedTiles, TRAINING_GROUND.name)) ?? "").startsWith(TRAINING_GROUND.name),
);

// 2. Roaming for a minute: stays in bounds, never inside an obstacle, and actually moves (REQ-17).
{
  const env = makeEnv(seeded(7));
  let state: CreatureState = createCreatureState(spawnPx, BLOB, env.pickTarget);
  const farWhelp: Vec2 = { x: 2 * TILE_SIZE, y: 2 * TILE_SIZE }; // Out of engagement range for the whole run.
  let inBounds = true;
  let clear = true;
  let travelled = 0;
  let prev = state.position;
  for (let i = 0; i < 60 * 60; i++) {
    state = stepCreature(state, farWhelp, FRAME_SEC, env).state;
    const p = state.position;
    if (p.x < env.bounds.minX || p.x > env.bounds.maxX || p.y < env.bounds.minY || p.y > env.bounds.maxY) inBounds = false;
    if (creatureHitsObstacle(p, blockedTiles)) clear = false;
    travelled += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  check("roaming for a minute keeps the creature inside the map bounds", inBounds);
  check("roaming for a minute never puts the creature inside an obstacle", clear);
  check("the creature moves around while roaming", travelled > 100, `travelled ${travelled.toFixed(0)} px`);
}

// 3. Engagement range (REQ-18): turns to engage when in range, and not before.
{
  const env = makeEnv(seeded(3));
  const base = createCreatureState(spawnPx, BLOB, env.pickTarget);
  const at = (d: number): Vec2 => ({ x: spawnPx.x + d, y: spawnPx.y });
  const inside = stepCreature({ ...base, position: spawnPx }, at(CREATURE_ENGAGE_RANGE_PX - 1), FRAME_SEC, env).state;
  const edge = stepCreature({ ...base, position: spawnPx }, at(CREATURE_ENGAGE_RANGE_PX), FRAME_SEC, env).state;
  const outside = stepCreature({ ...base, position: spawnPx }, at(CREATURE_ENGAGE_RANGE_PX + 1), FRAME_SEC, env).state;
  check("the creature engages when the whelp is inside the range", inside.mode === "engage");
  check("the range is inclusive at its edge", edge.mode === "engage");
  check("the creature stays roaming just outside the range", outside.mode === "roam");
}

// 3b. A wall between the two blocks the engagement, even inside the range. The wall is TRAINING_GROUND_OBSTACLES' row 10 (cols 16 to 23).
{
  const env = makeEnv(seeded(4));
  const tileCentre = (col: number, row: number): Vec2 => ({ x: col * TILE_SIZE + TILE_SIZE / 2, y: row * TILE_SIZE + TILE_SIZE / 2 });
  const creature = createCreatureState(tileCentre(19, 9), BLOB, env.pickTarget);
  const behindWall = stepCreature({ ...creature, position: tileCentre(19, 9) }, tileCentre(19, 11), FRAME_SEC, env).state;
  const clearLine = stepCreature({ ...creature, position: tileCentre(19, 9) }, tileCentre(19, 7), FRAME_SEC, env).state;
  check("the creature does not engage a whelp on the far side of a wall", behindWall.mode === "roam");
  check("the creature engages a whelp in range with a clear line", clearLine.mode === "engage");
}

// 4. Engaged creature walks toward the whelp, and drops back to roaming when the whelp leaves the range.
{
  const env = makeEnv(seeded(11));
  const whelp: Vec2 = { x: spawnPx.x - 40, y: spawnPx.y };
  let state = createCreatureState(spawnPx, BLOB, env.pickTarget);
  const before = Math.hypot(whelp.x - state.position.x, whelp.y - state.position.y);
  for (let i = 0; i < 30; i++) state = stepCreature(state, whelp, FRAME_SEC, env).state;
  const after = Math.hypot(whelp.x - state.position.x, whelp.y - state.position.y);
  check("an engaged creature closes the distance to the whelp", state.mode === "engage" && after < before, `${before.toFixed(1)} -> ${after.toFixed(1)} px`);

  const far: Vec2 = { x: spawnPx.x + 200, y: spawnPx.y };
  const left = stepCreature(state, far, FRAME_SEC, env).state;
  check("the creature keeps roaming when the whelp leaves its range", left.mode === "roam");
}

// 4b. Wedged on a wall corner: the creature stops making progress, gives up after about a second, and does not re-engage
// while the whelp stays in range. Here a wall at x > 100 blocks the creature's box, but the line of sight stays clear.
{
  const wallX = 100;
  const env: CreatureEnv = {
    bounds: mapBounds(CREATURE_SIZE / 2, grid.cols, grid.rows),
    isBlocked: (c: Vec2) => c.x + CREATURE_SIZE / 2 > wallX,
    blockedTiles: new Set<string>(),
    pickTarget: () => ({ x: 30, y: 50 }), // Roam target to the west, away from the wall.
  };
  const whelp: Vec2 = { x: 112, y: 50 };
  let state: CreatureState = { ...createCreatureState({ x: 90, y: 50 }, BLOB, env.pickTarget), mode: "roam" };
  // Half a second in: still engaged, not yet given up.
  for (let i = 0; i < 30; i++) state = stepCreature(state, whelp, FRAME_SEC, env).state;
  check("a wedged creature stays engaged for the first moments", state.mode === "engage" && !state.gaveUp, `stuck ${state.stuckSec.toFixed(2)} s`);
  // Two more seconds: it has given up by now.
  for (let i = 0; i < 120; i++) state = stepCreature(state, whelp, FRAME_SEC, env).state;
  check("a wedged creature gives up after about a second", state.gaveUp && state.mode === "roam");
  // Two seconds more: the creature walks west, away from the whelp, and never turns back to engage.
  const xAfterGiveUp = state.position.x;
  let reEngaged = false;
  for (let i = 0; i < 120; i++) {
    state = stepCreature(state, whelp, FRAME_SEC, env).state;
    if (state.mode === "engage") reEngaged = true;
  }
  check(
    "a creature that gave up does not re-engage while the whelp stays in range",
    !reEngaged,
    `x ${xAfterGiveUp.toFixed(1)} -> ${state.position.x.toFixed(1)}`,
  );
  const far = stepCreature(state, { x: 300, y: 50 }, FRAME_SEC, env).state;
  check("the give-up clears once the whelp leaves engagement range", far.gaveUp === false);
}

// 5. Contact damage respects the cooldown (REQ-19): standing in contact hits about once per second, not every frame.
{
  const env = makeEnv(seeded(5));
  // The whelp stands on the creature, so the boxes overlap for the whole run.
  let state: CreatureState = { ...createCreatureState(spawnPx, BLOB, env.pickTarget) };
  const hitFrames: number[] = [];
  const frames = Math.round(3 / FRAME_SEC);
  for (let i = 0; i < frames; i++) {
    const step = stepCreature(state, state.position, FRAME_SEC, env);
    state = step.state;
    if (step.hit) hitFrames.push(i);
  }
  const gaps = hitFrames.slice(1).map((f, i) => (f - hitFrames[i]) * FRAME_SEC);
  const minGap = gaps.length ? Math.min(...gaps) : 0;
  check(
    "standing in contact hits on the first frame, then at most once per cooldown",
    hitFrames.length >= 2 && minGap >= CREATURE_CONTACT_COOLDOWN_SEC - 0.02,
    `${hitFrames.length} hits in 3 s, closest gap ${minGap.toFixed(2)} s`,
  );
}

// 6. No hit without contact.
{
  const env = makeEnv(seeded(9));
  const apart = { x: spawnPx.x + 2 * CREATURE_SIZE, y: spawnPx.y }; // Boxes just clear of each other.
  const step = stepCreature({ ...createCreatureState(spawnPx, BLOB, env.pickTarget), position: spawnPx, cooldownSec: 0 }, apart, FRAME_SEC, env);
  check("a whelp not touching the creature takes no contact damage", step.hit === false);
}

// 7. The whelp's HP never drops below zero (defeat is PRD 07).
{
  const stats = createWhelpStats();
  takeDamage(stats, 3);
  check("contact damage lowers the whelp's HP", stats.hp === stats.maxHp - 3, `HP ${stats.hp}`);
  takeDamage(stats, 999);
  check("HP stops at zero", stats.hp === 0);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All creature checks passed");
