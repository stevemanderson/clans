// Movement rules for the whelp (PRD 03) and creatures (PRD 06). Pure functions with no Phaser import.
import { MAP_BORDER_PX, TILE_SIZE } from "../config/map";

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

// Reports whether a position would overlap an obstacle (see state/obstacles.ts).
export type Blocked = (p: Vec2) => boolean;

// Longest time step the rules accept. A long pause (a background tab, a debugger) must not teleport the whelp.
const MAX_STEP_SEC = 0.1;
// Largest distance moved in one check. Small enough that the whelp cannot pass through a one-tile obstacle.
const SUBSTEP_PX = 1;

// Returns where the whelp is after one frame of movement.
// dir is the stronger input this frame: each axis runs from -1 to 1. Diagonals are scaled to length 1
// so they are no faster than straight moves. Partial stick deflection moves proportionally slower.
// The result is clamped to bounds, so the whelp stops at the map edge.
// Obstacles: the whelp moves one axis at a time and stops at the first blocked position, so it slides
// along an obstacle it runs into and never passes through one.
export function nextPosition(
  from: Vec2,
  dir: Vec2,
  speed: number,
  dtSec: number,
  bounds: Bounds,
  isBlocked: Blocked = () => false,
): Vec2 {
  let x = dir.x;
  let y = dir.y;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }

  const step = speed * Math.min(dtSec, MAX_STEP_SEC);
  const afterX = slideAxis(from, "x", from.x + x * step, bounds.minX, bounds.maxX, isBlocked);
  return slideAxis(afterX, "y", from.y + y * step, bounds.minY, bounds.maxY, isBlocked);
}

// Where the centre of a square of half-size `half` can go on a map `cols` by `rows` tiles: inside the map
// border, so the whole square stays visible. The map size comes from its definition (Academy and Trials 02).
export function mapBounds(half: number, cols: number, rows: number): Bounds {
  return {
    minX: MAP_BORDER_PX + half,
    minY: MAP_BORDER_PX + half,
    maxX: cols * TILE_SIZE - MAP_BORDER_PX - half,
    maxY: rows * TILE_SIZE - MAP_BORDER_PX - half,
  };
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

// Moves one axis toward target (clamped to min..max) in SUBSTEP_PX pieces, stopping before the first blocked piece.
function slideAxis(
  pos: Vec2,
  axis: "x" | "y",
  target: number,
  min: number,
  max: number,
  isBlocked: Blocked,
): Vec2 {
  const start = pos[axis];
  const goal = clamp(target, min, max);
  const distance = Math.abs(goal - start);
  const sign = Math.sign(goal - start);
  const pieces = Math.ceil(distance / SUBSTEP_PX);

  let current = pos;
  for (let i = 1; i <= pieces; i++) {
    const offset = Math.min(i * SUBSTEP_PX, distance);
    const candidate: Vec2 = { ...current, [axis]: start + sign * offset };
    if (isBlocked(candidate)) {
      break;
    }
    current = candidate;
  }
  return current;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
