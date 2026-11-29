// Players on one screen (PRD same-screen-multiplayer-01). Pure functions with no Phaser import, so they can be checked without a renderer.
import { TILE_SIZE } from "../config/map";
import { KEYBOARD_DEVICE, MAX_WHELPS } from "../config/players";
import { GridSize, TileCoord } from "./obstacles";
import { nearestOpenTile } from "./combat";
import { length, Vec2 } from "./movement";

// Names the device that drives a whelp: the keyboard, or a joystick by its browser gamepad index.
export type DeviceId = string;

// Joystick id. A joystick keeps its browser index when it is unplugged and plugged back in, so the same
// joystick resumes the same whelp (REQ-37).
export function padDevice(index: number): DeviceId {
  return `pad:${index}`;
}

export { KEYBOARD_DEVICE };

// True when one more whelp fits under the cap (REQ-29). Joins are checked one at a time, so two presses in the same frame cannot exceed it.
export function canJoin(whelpCount: number, cap: number = MAX_WHELPS): boolean {
  return whelpCount < cap;
}

// True when the game can start: at least one device has joined the lobby (same-screen-multiplayer-01).
export function canStart(joinedCount: number): boolean {
  return joinedCount > 0;
}

// The tile a point sits in.
export function tileOf(p: Vec2): TileCoord {
  return { col: Math.floor(p.x / TILE_SIZE), row: Math.floor(p.y / TILE_SIZE) };
}

// The open tile a new whelp appears on, nearest the gate and not holding another whelp (REQ-28, edge cases).
// If every open tile holds a whelp already, two whelps share a tile, as the PRD allows.
export function gateSpawnTile(
  gate: TileCoord,
  grid: GridSize,
  blocked: ReadonlySet<string>,
  whelpTiles: readonly TileCoord[],
): TileCoord {
  const taken = new Set([...blocked, ...whelpTiles.map((t) => `${t.col},${t.row}`)]);
  try {
    return nearestOpenTile(gate, grid, taken);
  } catch {
    return nearestOpenTile(gate, grid, blocked);
  }
}

// Index of the whelp nearest to `from`, or -1 when there are none. Creatures use it to pick the whelp they go for.
export function nearestWhelpIndex(from: Vec2, whelps: readonly Vec2[]): number {
  let best = -1;
  let bestDist = Infinity;
  whelps.forEach((w, i) => {
    const dist = length({ x: w.x - from.x, y: w.y - from.y });
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

// Where the map camera centres so the whelps sit as near the middle as the map allows. This is the interim camera until
// same-screen-multiplayer-02 replaces it. The view never shows past the map edge when the map is larger than the view.
// `viewWorld` is the visible area in world pixels (screen size divided by zoom).
export function cameraCentre(points: readonly Vec2[], map: { width: number; height: number }, viewWorld: { width: number; height: number }): Vec2 {
  if (points.length === 0) {
    return { x: map.width / 2, y: map.height / 2 };
  }
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  const avg = { x: sum.x / points.length, y: sum.y / points.length };
  return {
    x: clampAxis(avg.x, map.width, viewWorld.width),
    y: clampAxis(avg.y, map.height, viewWorld.height),
  };
}

function clampAxis(centre: number, mapSize: number, viewSize: number): number {
  if (viewSize >= mapSize) {
    return mapSize / 2;
  }
  return Math.min(mapSize - viewSize / 2, Math.max(viewSize / 2, centre));
}
