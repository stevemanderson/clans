// How a creature with real art walks and faces (Drupal art, REQ-DR-3, REQ-DR-4). Pure functions with no Phaser import; the frame rule is the whelp's
// (state/whelpWalk.ts).
import { TILE_SIZE } from "../config/map";
import type { Vec2 } from "./movement";

// A creature that jumps further than this in one frame has been put somewhere else (a respawn), not walked there.
export const TELEPORT_PX = TILE_SIZE;

// How far a creature went since the last frame it was drawn, or null on its first frame, a jump (a respawn), or when it did not move.
export function creatureStep(last: Vec2 | null, now: Vec2, teleportPx: number = TELEPORT_PX): Vec2 | null {
  if (!last) {
    return null;
  }
  const step = { x: now.x - last.x, y: now.y - last.y };
  const d = Math.hypot(step.x, step.y);
  return d > 0 && d <= teleportPx ? step : null;
}

// Whether the drawing is flipped to face right. The art faces left, so a creature heading right is flipped, heading left is not, and one going
// straight up or down, or standing still, keeps the last choice.
export function flippedFor(stepX: number, previous: boolean): boolean {
  if (stepX > 0) {
    return true;
  }
  if (stepX < 0) {
    return false;
  }
  return previous;
}

// The texture key for a type's sheet at a frame.
export function monsterSpriteKey(sheet: string, frame: number): string {
  return `monster-${sheet}-${frame}`;
}
