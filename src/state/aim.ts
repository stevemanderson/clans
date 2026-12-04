// Aim for the attack (PRD 13). Pure functions with no Phaser import, so they can be checked without a renderer.
// The input layer turns the mouse, the sticks and a touch drag into directions; this module decides which one the aim follows.
import { AIM_CONE_HALF_ANGLE_DEG } from "../config/combat";
import { WHELP_SIZE } from "../config/whelp";
import { isInAttackRange } from "./combat";
import { length, Vec2 } from "./movement";

export interface AimState {
  // Unit vector the attack goes along.
  dir: Vec2;
  // Set only under the `stay` rule, once a manual aim has been made: nothing but the next manual aim turns the whelp (aim-settings REQ-2).
  held?: true;
}

// How a player's manual aim behaves (aim-settings REQ-2, REQ-3). `while used` is the shared rule; `stay` keeps the last manual aim.
export type ManualAimMode = "while used" | "stay";
export interface AimRule {
  mode: ManualAimMode;
  // Whether a creature in reach turns the aim. Off drops that step.
  autoTurn: boolean;
}
// The defaults reproduce shared-one-button-combat exactly (REQ-8).
export const DEFAULT_AIM_RULE: AimRule = { mode: "while used", autoTurn: true };

// The whelp starts facing down (REQ-43). Y grows downward on the screen.
const START_DIR: Vec2 = { x: 0, y: 1 };
const CONE_COS = Math.cos((AIM_CONE_HALF_ANGLE_DEG * Math.PI) / 180);
// Tolerance for float error, so a creature exactly on the aim line always counts as inside (REQ-42 edge case).
const EPSILON = 1e-9;

export function createAimState(): AimState {
  return { dir: { ...START_DIR } };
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

// Advances the aim one frame, for every device (touch-one-button-combat REQ-2 to REQ-4, REQ-9; shared-one-button-combat REQ-1). It names no
// device: a manual aim (a drag past the dead zone, or a stick) wins, then the direction to a close creature, then the way the whelp
// is moving. With none of them the aim holds. Every argument is a unit vector or null, except moveDir, which is the movement input.
// The rule (aim-settings REQ-2, REQ-3) defaults to the shared one: under `stay` a manual aim is held until the next manual aim, and
// with auto-turn off the creature step is dropped.
export function stepAutoAim(a: AimState, manualDir: Vec2 | null, targetDir: Vec2 | null, moveDir: Vec2, rule: AimRule = DEFAULT_AIM_RULE): AimState {
  const stay = rule.mode === "stay";
  if (manualDir) {
    return stay ? { dir: manualDir, held: true } : { dir: manualDir };
  }
  if (stay && a.held) {
    return a;
  }
  if (rule.autoTurn && targetDir) {
    return { dir: targetDir };
  }
  const moving = unitOrNull(moveDir);
  return moving ? { dir: moving } : a;
}

// The aim while a skill charges (Clan skills 01, REQ-139): a manual aim wins, then the movement input, and with neither the aim
// holds. The auto-turn to a close creature and the follow-movement rule are off for the whole charge, since the player is steering.
export function steerAim(a: AimState, manualDir: Vec2 | null, moveDir: Vec2): AimState {
  const next = stepAutoAim(a, manualDir, null, moveDir);
  // A held manual aim (the `stay` rule) is still held after the charge steers.
  return a.held && !next.held ? { ...next, held: true } : next;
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

// How long the mouse stays a manual aim after it last moved (shared-one-button-combat REQ-2). Seconds left after this frame:
// the full hold while the pointer moved over the canvas or the button is down, zero once it leaves the canvas, and otherwise
// the old value counting down. The mouse is a manual aim exactly while this is above zero.
export function stepMouseHold(remainingSec: number, holdSec: number, onCanvas: boolean, moved: boolean, buttonDown: boolean, dtSec: number): number {
  if (!onCanvas) {
    return 0;
  }
  if (moved || buttonDown) {
    return holdSec;
  }
  return Math.max(0, remainingSec - dtSec);
}
