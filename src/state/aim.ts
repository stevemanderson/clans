// Aim for the attack (PRD 13). Pure functions with no Phaser import, so they can be checked without a renderer.
// The input layer turns the mouse and the right stick into directions; this module decides which one the aim follows.
import { AIM_CONE_HALF_ANGLE_DEG } from "../config/combat";
import { WHELP_SIZE } from "../config/whelp";
import { isInAttackRange } from "./combat";
import { length, Vec2 } from "./movement";

export interface AimState {
  // Unit vector the attack goes along.
  dir: Vec2;
  // False until a mouse or stick aim has set it. Until then the aim follows the whelp's last movement (REQ-43).
  aimed: boolean;
}

// The whelp starts facing down (REQ-43). Y grows downward on the screen.
const START_DIR: Vec2 = { x: 0, y: 1 };
const CONE_COS = Math.cos((AIM_CONE_HALF_ANGLE_DEG * Math.PI) / 180);
// Tolerance for float error, so a creature exactly on the aim line always counts as inside (REQ-42 edge case).
const EPSILON = 1e-9;

export function createAimState(): AimState {
  return { dir: { ...START_DIR }, aimed: false };
}

// The unit vector along v, or null when v has no length.
export function unitOrNull(v: Vec2): Vec2 | null {
  const len = length(v);
  if (len < EPSILON) {
    return null;
  }
  return { x: v.x / len, y: v.y / len };
}

// Unit direction from a whelp to the mouse pointer's world point, or null when the pointer sits on the whelp (REQ-40).
// Both points are world pixels, so game state never reads the mouse itself.
export function mouseAimDir(origin: Vec2, pointer: Vec2): Vec2 | null {
  const toPointer = { x: pointer.x - origin.x, y: pointer.y - origin.y };
  if (length(toPointer) < WHELP_SIZE / 2) {
    return null;
  }
  return unitOrNull(toPointer);
}

// Advances the aim one frame. A stick aim, or a mouse aim this frame, sets the aim, and the stick wins if both do.
// When neither does, the aim holds. Before anything has aimed, it follows the direction the whelp is moving (REQ-43).
// stickDir and mouseDir are unit vectors or null (null: no aim input this frame); moveDir is the movement input.
export function stepAim(a: AimState, stickDir: Vec2 | null, mouseDir: Vec2 | null, moveDir: Vec2): AimState {
  if (stickDir) {
    return { dir: stickDir, aimed: true };
  }
  if (mouseDir) {
    return { dir: mouseDir, aimed: true };
  }
  if (!a.aimed) {
    const moving = unitOrNull(moveDir);
    if (moving) {
      return { dir: moving, aimed: false };
    }
  }
  return a;
}

// Unit direction from the whelp to the nearest living creature within `reachPx`, or null when none is in reach or the nearest
// sits on the whelp's centre (touch-one-button-combat REQ-3). Unlike nearestInAim there is no cone: this is what the aim turns to.
// On a tie the first in the list wins, so the aim does not flicker.
export function nearestCreatureDir(
  whelp: Vec2,
  creatures: ReadonlyArray<{ position: Vec2; defeated: boolean }>,
  reachPx: number,
): Vec2 | null {
  let best: Vec2 | null = null;
  let bestDist = Infinity;
  for (const c of creatures) {
    if (c.defeated || !isInAttackRange(whelp, c.position, reachPx)) {
      continue;
    }
    const to = { x: c.position.x - whelp.x, y: c.position.y - whelp.y };
    const dist = length(to);
    if (dist < bestDist) {
      bestDist = dist;
      best = to;
    }
  }
  return best ? unitOrNull(best) : null;
}

// Advances the aim one frame for a device with no standing aim input (touch-one-button-combat REQ-2 to REQ-4, REQ-9). It names no
// device: a manual aim (a drag past the dead zone, or a stick) wins, then the direction to a close creature, then the way the whelp
// is moving. With none of them the aim holds. Every argument is a unit vector or null, except moveDir, which is the movement input.
export function stepAutoAim(a: AimState, manualDir: Vec2 | null, targetDir: Vec2 | null, moveDir: Vec2): AimState {
  if (manualDir) {
    return { dir: manualDir, aimed: true };
  }
  if (targetDir) {
    return { dir: targetDir, aimed: false };
  }
  const moving = unitOrNull(moveDir);
  return moving ? { dir: moving, aimed: false } : a;
}

// True when the creature's centre lies inside the cone centred on `aim` (REQ-42). The cone's half-angle is one config value.
// A creature exactly on the whelp's centre has no direction, so it counts as inside.
export function inAimCone(aim: Vec2, whelp: Vec2, creature: Vec2): boolean {
  const toCreature = unitOrNull({ x: creature.x - whelp.x, y: creature.y - whelp.y });
  if (!toCreature) {
    return true;
  }
  const cos = aim.x * toCreature.x + aim.y * toCreature.y;
  return cos >= CONE_COS - EPSILON;
}

// Index of the nearest living creature that is both within `reachPx` and inside the aim cone, or -1 when none is (REQ-42, REQ-45).
// A creature outside the cone is never hit, however close it is.
export function nearestInAim(
  whelp: Vec2,
  aim: Vec2,
  creatures: ReadonlyArray<{ position: Vec2; defeated: boolean }>,
  reachPx: number,
): number {
  let best = -1;
  let bestDist = Infinity;
  creatures.forEach((c, i) => {
    if (c.defeated || !isInAttackRange(whelp, c.position, reachPx) || !inAimCone(aim, whelp, c.position)) {
      return;
    }
    const dist = length({ x: c.position.x - whelp.x, y: c.position.y - whelp.y });
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}
