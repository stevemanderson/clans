// Movement rules for the whelp (PRD 03). Pure functions with no Phaser import.

export interface Vec2 {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

// Longest time step the rules accept. A long pause (a background tab, a debugger) must not teleport the whelp.
const MAX_STEP_SEC = 0.1;

// Returns where the whelp is after one frame of movement.
// dir is the stronger input this frame: each axis runs from -1 to 1. Diagonals are scaled to length 1
// so they are no faster than straight moves. Partial stick deflection moves proportionally slower.
// The result is clamped to bounds, so the whelp stops at the map edge.
export function nextPosition(from: Vec2, dir: Vec2, speed: number, dtSec: number, bounds: Bounds): Vec2 {
  let x = dir.x;
  let y = dir.y;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }

  const step = speed * Math.min(dtSec, MAX_STEP_SEC);
  return {
    x: clamp(from.x + x * step, bounds.minX, bounds.maxX),
    y: clamp(from.y + y * step, bounds.minY, bounds.maxY),
  };
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
