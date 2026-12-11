// Players on one screen (PRD same-screen-multiplayer-01). Pure functions with no Phaser import, so they can be checked without a renderer.
import { TILE_SIZE } from "../config/map";
import { KEYBOARD_DEVICE, MAX_WHELPS, TOUCH_DEVICE, WHELP_COLORS } from "../config/players";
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

// A seat on another screen in a network session, by the relay's seat number (Network play 02b). It is a device like any other: the host's
// lobby and, from slice 03, its input read it by this id.
export function remoteDevice(seat: number): DeviceId {
  return `remote:${seat}`;
}

export function isRemoteDevice(device: DeviceId): boolean {
  return device.startsWith("remote:");
}

// The relay seat a remote device stands for, or null for any other device.
export function remoteSeatOf(device: DeviceId): number | null {
  const n = isRemoteDevice(device) ? Number(device.slice("remote:".length)) : NaN;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export { KEYBOARD_DEVICE, TOUCH_DEVICE };

// True when one more whelp fits under the cap (REQ-29). Joins are checked one at a time, so two presses in the same frame cannot exceed it.
export function canJoin(whelpCount: number, cap: number = MAX_WHELPS): boolean {
  return whelpCount < cap;
}

// The colour of a whelp, by its join order (same-screen-multiplayer-04, REQ-52). The first whelp gets the first colour, and so on.
// The palette has one colour per whelp the cap allows, so a join never runs past it.
export function whelpColor(joinIndex: number): number {
  return WHELP_COLORS[joinIndex % WHELP_COLORS.length];
}

// True when the game can start: at least one device has joined the lobby (same-screen-multiplayer-01), and every joined
// device has locked its clan (Clans 01, REQ-125).
export function canStart(joinedCount: number, lockedCount: number): boolean {
  return joinedCount > 0 && lockedCount === joinedCount;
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
