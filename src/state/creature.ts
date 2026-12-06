// Wild creature rules (PRD 06). Pure functions with no Phaser import, so they can be checked without a renderer.
import {
  CREATURE_CONTACT_COOLDOWN_SEC,
  CREATURE_ENGAGE_RANGE_PX,
  CREATURE_RETARGET_SEC,
  CREATURE_SIZE,
  CREATURE_STUCK_SEC,
} from "../config/creature";
import type { EnemyType } from "../config/enemy-types";
import { TILE_SIZE } from "../config/map";
import { WHELP_SIZE } from "../config/whelp";
import { findEnemyType, hitboxOf } from "./enemy-types";
import { boxHitsBlockedTile, GridSize, segmentHitsBlockedTile, TileCoord } from "./obstacles";
import { Blocked, Bounds, nextPosition, Vec2, length } from "./movement";
import { ActiveEffects, NO_EFFECTS } from "./effects";
import { createReactiveState, ReactiveState } from "./reactive";

// A target closer than this counts as reached, so the creature picks the next one.
const REACHED_PX = 2;
// An engaged step that moves less than this counts as no progress (the creature is blocked).
const PROGRESS_PX = 0.01;

export type CreatureMode = "roam" | "engage";

export interface CreatureState extends ReactiveState {
  // The enemy type this creature was spawned as. Its stats (HP, contact damage, speeds) come from here (PRD 12, REQ-38).
  type: EnemyType;
  position: Vec2;
  mode: CreatureMode;
  // Where the creature is walking to while roaming. Unused while engaged, where it walks to the whelp.
  target: Vec2;
  retargetInSec: number;
  // Time until the creature can hit the whelp again. Zero means it can hit now.
  cooldownSec: number;
  // An armed creature's weapon cooldown (Status effects 02), stepped by enemyAttack() in state/enemy-attack.ts.
  attackCooldownSec: number;
  // Time spent engaged without moving, e.g. wedged on a wall corner.
  stuckSec: number;
  // Set after the creature gives up a stuck engagement. Cleared when the whelp leaves engagement range.
  gaveUp: boolean;
  // Hit points. Reduced by the whelp's attack (PRD 07).
  hp: number;
  // Set when the creature is defeated (PRD 07). A defeated creature is off the map and does not roam, engage or hit.
  defeated: boolean;
  // Status effects running on the creature (Status effects 01). The scene steps them each frame (state/effects.ts).
  effects: ActiveEffects;
}

// What the creature's effects do to it this frame (Status effects 01): its speed multiplied by speedFactor (freeze,
// REQ-112), and while stalled it neither moves nor lands a contact hit (lightning, REQ-113).
export interface CreatureStatus {
  speedFactor: number;
  stalled: boolean;
}

const NO_STATUS: CreatureStatus = { speedFactor: 1, stalled: false };

// Everything one step needs from the scene: the map bounds, the obstacle check for the creature's box,
// and a source of roam targets (injected so tests can make it deterministic).
export interface CreatureEnv {
  bounds: Bounds;
  isBlocked: Blocked;
  // Blocked tiles, for line of sight: a wall between the creature and the whelp stops the engagement.
  blockedTiles: ReadonlySet<string>;
  pickTarget: () => Vec2;
}

export interface CreatureStep {
  state: CreatureState;
  // True on the frame the creature lands a contact hit. The caller applies the damage.
  hit: boolean;
}

// Checks the creature's spawn tile at startup, so a bad spawn fails at startup and not as a creature inside an obstacle (PRD 06 edge cases).
// The error names `mapName` rather than a config file, since several maps share this check (Academy and Trials 02).
export function validateCreatureSpawn(
  spawn: TileCoord,
  grid: GridSize,
  start: TileCoord,
  blocked: ReadonlySet<string>,
  mapName: string,
): void {
  if (spawn.col < 0 || spawn.col >= grid.cols || spawn.row < 0 || spawn.row >= grid.rows) {
    throw new Error(`${mapName}: creature spawn (${spawn.col}, ${spawn.row}) is outside the ${grid.cols}x${grid.rows} map.`);
  }
  if (spawn.col === start.col && spawn.row === start.row) {
    throw new Error(`${mapName}: creature spawn (${spawn.col}, ${spawn.row}) is the start tile.`);
  }
  if (blocked.has(`${spawn.col},${spawn.row}`)) {
    throw new Error(`${mapName}: creature spawn (${spawn.col}, ${spawn.row}) is on an obstacle.`);
  }
}

// Checks every creature spawn at startup: each one passes validateCreatureSpawn, names a known enemy type (PRD 12, REQ-38),
// and no two share a tile.
export function validateCreatureSpawns(
  spawns: ReadonlyArray<TileCoord & { type: string }>,
  grid: GridSize,
  start: TileCoord,
  blocked: ReadonlySet<string>,
  mapName: string,
): void {
  const seen = new Set<string>();
  for (const spawn of spawns) {
    validateCreatureSpawn(spawn, grid, start, blocked, mapName);
    findEnemyType(spawn.type);
    const key = `${spawn.col},${spawn.row}`;
    if (seen.has(key)) {
      throw new Error(`${mapName}: creature spawn (${key}) is listed twice.`);
    }
    seen.add(key);
  }
}

export function createCreatureState(spawn: Vec2, type: EnemyType, pickTarget: () => Vec2): CreatureState {
  return {
    type,
    position: { ...spawn },
    mode: "roam",
    target: pickTarget(),
    retargetInSec: CREATURE_RETARGET_SEC,
    cooldownSec: 0,
    attackCooldownSec: 0,
    stuckSec: 0,
    gaveUp: false,
    hp: type.maxHp,
    defeated: false,
    effects: NO_EFFECTS,
    ...createReactiveState(type),
  };
}

// Takes damage off the creature's HP, never below zero. Whether that defeats it is decided per frame by frameOutcome (state/combat.ts).
export function damageCreature(c: CreatureState, amount: number): void {
  c.hp = Math.max(0, c.hp - amount);
}

// True when the whelp's centre is within the engagement range (PRD 06 REQ-18). The range is inclusive, measured centre to centre.
// A wall on the line between the two blocks the view, so the creature does not engage through it.
export function isInEngageRange(creature: Vec2, whelp: Vec2, blockedTiles: ReadonlySet<string>): boolean {
  const inRange = length({ x: whelp.x - creature.x, y: whelp.y - creature.y }) <= CREATURE_ENGAGE_RANGE_PX;
  return inRange && !segmentHitsBlockedTile(creature, whelp, TILE_SIZE, blockedTiles);
}

// True when the creature's box and the whelp's box overlap. Touching an edge does not count, as for obstacles.
// `targetSize` is the target's box size: a whelp's by default, a creature's for a minion (Undead take damage, REQ-193).
export function isInContact(creature: Vec2, whelp: Vec2, targetSize: number = WHELP_SIZE, creatureSize: number = CREATURE_SIZE): boolean {
  const reach = (creatureSize + targetSize) / 2; // The two half-sizes added together.
  return Math.abs(creature.x - whelp.x) < reach && Math.abs(creature.y - whelp.y) < reach;
}

// Advances the creature one frame. Roams toward its target, or turns to engage the whelp when it is in range,
// and reports a contact hit when the whelp is touching and the cooldown has run out. A hit starts the cooldown.
// The state is returned as new values; the input is not changed.
// A defeated creature is off the map (PRD 07): it does not move and does not hit.
// Its status (Status effects 01) slows it, or while stalled stops it moving and hitting.
export function stepCreature(
  c: CreatureState,
  whelp: Vec2,
  dtSec: number,
  env: CreatureEnv,
  status: CreatureStatus = NO_STATUS,
  targetSize: number = WHELP_SIZE,
): CreatureStep {
  if (c.defeated) {
    return { state: c, hit: false };
  }
  const cooldownSec = Math.max(0, c.cooldownSec - dtSec);
  const inRange = length(sub(whelp, c.position)) <= CREATURE_ENGAGE_RANGE_PX;
  // Once the whelp is out of range, a gave-up creature may engage again if the whelp comes back.
  const gaveUp = c.gaveUp && inRange;
  const engaged = !gaveUp && isInEngageRange(c.position, whelp, env.blockedTiles);
  const mode: CreatureMode = engaged ? "engage" : "roam";

  let target = c.target;
  let retargetInSec = c.retargetInSec - dtSec;
  if (mode === "roam") {
    // Leaving an engagement means the old target may be far away, so start a fresh roam.
    const leftEngage = c.mode === "engage";
    if (leftEngage || retargetInSec <= 0 || length(sub(c.target, c.position)) < REACHED_PX) {
      target = env.pickTarget();
      retargetInSec = CREATURE_RETARGET_SEC;
    }
  }

  const aim = mode === "engage" ? whelp : target;
  const toAim = sub(aim, c.position);
  const dist = length(toAim);
  const dir = dist > 0 ? { x: toAim.x / dist, y: toAim.y / dist } : { x: 0, y: 0 };
  const speed = (mode === "engage" ? c.type.chaseSpeed : c.type.roamSpeed) * status.speedFactor;
  // A type with a bigger hitbox is stopped by walls and the map edge at its own size, not the default creature size.
  const size = hitboxOf(c.type);
  const grown = (size - CREATURE_SIZE) / 2;
  const bounds = grown === 0 ? env.bounds : { minX: env.bounds.minX + grown, minY: env.bounds.minY + grown, maxX: env.bounds.maxX - grown, maxY: env.bounds.maxY - grown };
  const isBlocked = grown === 0 ? env.isBlocked : (center: Vec2) => creatureHitsObstacle(center, env.blockedTiles, size);
  const position = status.stalled ? c.position : nextPosition(c.position, dir, speed, dtSec, bounds, isBlocked);

  // Check contact after moving, so the hit uses where the creature now is. A stalled creature lands no hit.
  const touching = isInContact(position, whelp, targetSize, size);
  const hit = touching && cooldownSec <= 0 && !status.stalled;

  // An engaged creature that is neither touching the whelp nor moving is wedged. After a while it gives up,
  // and roams with a fresh target instead.
  const moved = length(sub(position, c.position));
  // A stall is not being wedged, so it does not count toward giving up.
  const wedged = mode === "engage" && !touching && !status.stalled && moved < PROGRESS_PX;
  const stuckSec = wedged ? c.stuckSec + dtSec : 0;
  const giveUp = stuckSec >= CREATURE_STUCK_SEC;

  return {
    state: giveUp
      ? {
          type: c.type,
          position,
          mode: "roam",
          target: env.pickTarget(),
          retargetInSec: CREATURE_RETARGET_SEC,
          cooldownSec: hit ? CREATURE_CONTACT_COOLDOWN_SEC : cooldownSec,
          stuckSec: 0,
          gaveUp: true,
          hp: c.hp,
          defeated: c.defeated,
          effects: c.effects,
          attackCooldownSec: c.attackCooldownSec,
          guardSec: c.guardSec,
          abilityCooldownSec: c.abilityCooldownSec,
        }
      : {
          type: c.type,
          position,
          mode,
          target,
          retargetInSec,
          cooldownSec: hit ? CREATURE_CONTACT_COOLDOWN_SEC : cooldownSec,
          stuckSec,
          gaveUp,
          hp: c.hp,
          defeated: c.defeated,
          effects: c.effects,
          attackCooldownSec: c.attackCooldownSec,
          guardSec: c.guardSec,
          abilityCooldownSec: c.abilityCooldownSec,
        },
    hit,
  };
}

// Whether a creature box of the given half-size, centred here, overlaps an obstacle. Used by the scene as the creature's Blocked check.
export function creatureHitsObstacle(center: Vec2, blocked: ReadonlySet<string>, size: number = CREATURE_SIZE): boolean {
  return boxHitsBlockedTile(center, size / 2, TILE_SIZE, blocked);
}

function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}
