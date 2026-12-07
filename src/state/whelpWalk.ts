// Which way the whelp faces and which frame of its walk shows (Whelp art 02, REQ-WB-1, REQ-WB-2, REQ-WB-4). Pure functions with no Phaser import.
import { WALK_FRAME_PX } from "../config/whelp";
import { WHELP_WALK_FRAMES, WhelpDirection } from "../config/whelp-art";
import type { Vec2 } from "./movement";

// The direction a move points: the larger axis wins, and an exact tie, or no move at all, keeps `previous`. Y grows downward on the screen, so a
// positive y is down.
export function facingFor(move: Vec2, previous: WhelpDirection): WhelpDirection {
  const ax = Math.abs(move.x);
  const ay = Math.abs(move.y);
  if (ax === ay) {
    return previous;
  }
  if (ax > ay) {
    return move.x > 0 ? "right" : "left";
  }
  return move.y > 0 ? "down" : "up";
}

// The walk frame, 0 to `frames` - 1, for the distance in pixels walked since the whelp last stood still: a new frame every `stepPx`, round and round. No
// distance is frame 0, the idle pose.
export function walkFrame(distancePx: number, stepPx: number = WALK_FRAME_PX, frames: number = WHELP_WALK_FRAMES): number {
  if (!(distancePx > 0) || !(stepPx > 0)) {
    return 0;
  }
  return Math.floor(distancePx / stepPx) % frames;
}

// The texture key for a drawing in a direction at a frame in a set of colours, so each is made once and reused.
export function whelpSpriteKey(drawingId: string, direction: WhelpDirection, frame: number, colors: { body: number; marking: number; outline: number }): string {
  return `whelp-sheet-${drawingId}-${direction}-${frame}-${[colors.body, colors.marking, colors.outline].map((c) => c.toString(16)).join("-")}`;
}
