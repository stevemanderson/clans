// Lingering bodies (Raise Dead 01). Pure functions with no Phaser import, so they can be checked without a renderer.
// A body is what a defeated creature leaves where it fell. It is not a creature: it never joins the creature list, whose indices
// belong to Trial goals, kill credit and respawn timers (REQ-162, REQ-167).
import { BODY_FADE_SEC, BODY_LIFETIME_SEC } from "../config/body";
import type { EnemyType } from "../config/enemy-types";
import type { CreatureState } from "./creature";
import type { Vec2 } from "./movement";

export interface Body {
  // The enemy type of the creature that fell, so the body is drawn as it and a later use can tell what it was.
  type: EnemyType;
  position: Vec2;
  // Seconds before the body is removed.
  leftSec: number;
}

// Checks the body config at startup (REQ-163): a time above zero, and a fade that is not negative or longer than the time.
export function validateBodyConfig(lifetimeSec: number = BODY_LIFETIME_SEC, fadeSec: number = BODY_FADE_SEC): void {
  if (!(lifetimeSec > 0) || !Number.isFinite(lifetimeSec)) {
    throw new Error("The body lifetime must be above zero. Fix BODY_LIFETIME_SEC in config/body.ts.");
  }
  if (!(fadeSec >= 0) || !Number.isFinite(fadeSec) || fadeSec > lifetimeSec) {
    throw new Error("The body fade must be zero or more, and no longer than the body's lifetime. Fix BODY_FADE_SEC in config/body.ts.");
  }
}

// A new body at a position, with the whole lifetime left.
export function createBody(type: EnemyType, position: Vec2, lifetimeSec: number = BODY_LIFETIME_SEC): Body {
  return { type, position: { ...position }, leftSec: lifetimeSec };
}

// The body a creature leaves when it is defeated, or null when it is not defeated now: still up, or already defeated, so one
// defeat leaves one body (REQ-162). Call it before the defeat is recorded on the creature.
export function bodyOnDefeat(c: Pick<CreatureState, "type" | "position" | "hp" | "defeated">): Body | null {
  if (c.defeated || c.hp > 0) {
    return null;
  }
  return createBody(c.type, c.position);
}

// Counts every body's time down one frame and drops those whose time has run out (REQ-163). The input is not changed.
export function stepBodies(bodies: readonly Body[], dtSec: number): Body[] {
  return bodies.map((b) => ({ ...b, leftSec: b.leftSec - dtSec })).filter((b) => b.leftSec > 0);
}

// How solid a body is drawn, 0 to 1 (REQ-164): fully until the last `fadeSec`, then falling to zero as its time runs out.
export function bodyOpacity(body: Pick<Body, "leftSec">, fadeSec: number = BODY_FADE_SEC): number {
  if (fadeSec <= 0 || body.leftSec >= fadeSec) {
    return 1;
  }
  return Math.max(0, body.leftSec / fadeSec);
}
