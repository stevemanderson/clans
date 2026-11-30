// Checks for the bow projectile rules (PRD 14, REQ-46): flight along the aim, what stops it, and the damage it carries.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { TILE_SIZE } from "../src/config/map";
import { CREATURE_SIZE } from "../src/config/creature";
import { PROJECTILE_RADIUS_PX } from "../src/config/weapons";
import { findWeapon, rangePx } from "../src/state/weapons";
import { createProjectile, ProjectileState, stepProjectile } from "../src/state/projectile";
import { createBlockedTiles } from "../src/state/obstacles";
import { Vec2 } from "../src/state/movement";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const BOW = findWeapon("bow");
// The bow's reach in pixels: its Range total (PRD 17, REQ-69).
const BOW_REACH_PX = rangePx(BOW.range);
const RIGHT: Vec2 = { x: 1, y: 0 };
const LEFT: Vec2 = { x: -1, y: 0 };
const FRAME_SEC = 1 / 60;
const NO_BLOCKS = new Set<string>();
const NO_TARGETS: { position: Vec2; defeated: boolean }[] = [];
// A map size for these checks, from a definition (Academy and Trials 02); only its edges matter here.
const MAP_WIDTH_PX = 1280;
const MAP_HEIGHT_PX = 960;

// A projectile fired from (x, y) along `dir`, with the bow's speed, its reach and a damage of 2.
function fire(x: number, y: number, dir: Vec2): ProjectileState {
  return createProjectile({ x, y }, dir, BOW, 2, BOW_REACH_PX);
}

// Steps one projectile until it is removed or the frames run out. Returns the last state, and what it hit.
function runUntilGone(
  start: ProjectileState,
  blocked: ReadonlySet<string>,
  targets: { position: Vec2; defeated: boolean }[],
  maxFrames = 600,
): { hitIndex: number; frames: number; last: ProjectileState } {
  let state: ProjectileState | null = start;
  let last = start;
  let hitIndex = -1;
  let frames = 0;
  while (state && frames < maxFrames) {
    const step = stepProjectile(state, FRAME_SEC, blocked, targets, MAP_WIDTH_PX, MAP_HEIGHT_PX);
    frames++;
    if (step.hitIndex >= 0) hitIndex = step.hitIndex;
    if (step.state) last = step.state;
    state = step.state;
  }
  return { hitIndex, frames, last };
}

// REQ-46: bow fires a projectile that flies along the aim at the configured speed.
{
  const p = fire(100, 100, RIGHT);
  const step = stepProjectile(p, 0.1, NO_BLOCKS, NO_TARGETS, MAP_WIDTH_PX, MAP_HEIGHT_PX);
  check("REQ-46: a projectile moves along the aim at the configured speed", step.state !== null && Math.abs(step.state.position.x - (100 + BOW.projectileSpeedPx! * 0.1)) < 1e-9);
  check("REQ-46: a projectile stays on the aim line", step.state !== null && step.state.position.y === 100);
}

// REQ-46: a projectile is removed at the end of its reach, and not before.
{
  const result = runUntilGone(fire(20, 100, RIGHT), NO_BLOCKS, NO_TARGETS);
  const end = 20 + BOW_REACH_PX;
  // The last kept position is one frame short of the end, since the frame that spends the last of the reach removes it.
  const oneFrame = BOW.projectileSpeedPx! * FRAME_SEC;
  // Each frame moves one step of oneFrame, so the reach is spent on the frame that covers it.
  const expectedFrames = Math.round(BOW_REACH_PX / oneFrame);
  check("REQ-46: a projectile is removed at the end of its reach", result.frames === expectedFrames, `frames ${result.frames}, expected ${expectedFrames}`);
  check(
    "REQ-46: it flies the full reach and no further",
    result.last.position.x <= end + 1e-9 && result.last.position.x >= end - oneFrame - 1e-9,
    `last x ${result.last.position.x.toFixed(1)}, end ${end}`,
  );
}

// REQ-46: a projectile that meets a creature hits it, and is removed.
{
  const creature = { position: { x: 60, y: 100 }, defeated: false };
  const step = stepProjectile(fire(20, 100, RIGHT), 0.5, NO_BLOCKS, [creature], MAP_WIDTH_PX, MAP_HEIGHT_PX);
  check("REQ-46: a projectile that touches a creature hits it", step.hitIndex === 0, `hit index ${step.hitIndex}`);
  check("REQ-46: a projectile that hits is removed", step.state === null);
}

// REQ-46: with two creatures in line, the projectile hits the first it touches, not the one behind.
{
  const near = { position: { x: 50, y: 100 }, defeated: false };
  const far = { position: { x: 70, y: 100 }, defeated: false };
  const step = stepProjectile(fire(20, 100, RIGHT), 0.5, NO_BLOCKS, [far, near], MAP_WIDTH_PX, MAP_HEIGHT_PX);
  check("REQ-46: the first creature touched takes the hit", step.hitIndex === 1, `hit index ${step.hitIndex}`);
}

// REQ-46: a defeated creature is off the map, so the projectile passes through it.
{
  const defeated = { position: { x: 50, y: 100 }, defeated: true };
  const result = runUntilGone(fire(20, 100, RIGHT), NO_BLOCKS, [defeated]);
  check("REQ-46: a projectile passes a defeated creature", result.hitIndex === -1);
}

// Touch radius: a creature counts when the projectile comes within its half-size plus the radius, and not beyond that.
{
  const touchOffset = CREATURE_SIZE / 2 + PROJECTILE_RADIUS_PX;
  const touching = stepProjectile(
    fire(20, 100, RIGHT),
    0.5,
    NO_BLOCKS,
    [{ position: { x: 50, y: 100 + touchOffset - 0.5 }, defeated: false }],
    MAP_WIDTH_PX,
    MAP_HEIGHT_PX,
  );
  const missing = stepProjectile(
    fire(20, 100, RIGHT),
    0.5,
    NO_BLOCKS,
    [{ position: { x: 50, y: 100 + touchOffset + 1 }, defeated: false }],
    MAP_WIDTH_PX,
    MAP_HEIGHT_PX,
  );
  check("a creature just within the touch radius is hit", touching.hitIndex === 0);
  check("a creature just outside the touch radius is passed", missing.hitIndex === -1);
}

// REQ-46: a projectile stops at the first obstacle it meets, and is removed.
{
  // Tile (3, 1) is blocked: x from 48 to 64. The projectile starts at x 20 on row 1 (y 16 to 32) and runs right.
  const blocked = createBlockedTiles([{ kind: "wall", col: 3, row: 1 }]);
  const result = runUntilGone(fire(20, 24, RIGHT), blocked, []);
  check("REQ-46: a projectile stops at a wall", result.hitIndex === -1 && result.frames < 600);
  check("REQ-46: it stops before the wall, not inside it", result.last.position.x < 48, `last x ${result.last.position.x.toFixed(1)}`);
}

// REQ-46: a creature in front of the wall is hit before the wall stops the projectile.
{
  const blocked = createBlockedTiles([{ kind: "wall", col: 5, row: 1 }]);
  const creature = { position: { x: 40, y: 24 }, defeated: false };
  const result = runUntilGone(fire(20, 24, RIGHT), blocked, [creature]);
  check("REQ-46: a creature before the wall takes the hit", result.hitIndex === 0);
}

// Edge: a projectile that would leave the map is removed at the map edge.
{
  const result = runUntilGone(fire(4, MAP_HEIGHT_PX / 2, LEFT), NO_BLOCKS, []);
  check("a projectile leaving the map is removed at the edge", result.frames < 600 && result.last.position.x >= 0);
  const offRight = stepProjectile(fire(MAP_WIDTH_PX - 1, 100, RIGHT), 0.5, NO_BLOCKS, [], MAP_WIDTH_PX, MAP_HEIGHT_PX);
  check("a projectile at the right edge is removed when it would leave", offRight.state === null);
}

// Damage: the projectile carries the damage it was fired with, and keeps it while it flies.
{
  const p = fire(20, 100, RIGHT);
  const step = stepProjectile(p, FRAME_SEC, NO_BLOCKS, NO_TARGETS, MAP_WIDTH_PX, MAP_HEIGHT_PX);
  check("the projectile keeps its damage while it flies", step.state !== null && step.state.damage === 2);
}

// A projectile is only made from a ranged weapon.
{
  let message = "";
  try {
    createProjectile({ x: 0, y: 0 }, RIGHT, findWeapon("sword"), 2, 32);
  } catch (e) {
    message = (e as Error).message;
  }
  check("a melee weapon cannot make a projectile", message.includes("ranged"), message);
}

console.log(failures === 0 ? "All projectile checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
