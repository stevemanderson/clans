// Obstacle rules (PRD 05). Pure functions with no Phaser import.
import { ObstaclePlacement } from "../config/training-ground";
import { Vec2 } from "./movement";

export interface GridSize {
  cols: number;
  rows: number;
}

export interface TileCoord {
  col: number;
  row: number;
}

function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

// The set of blocked tiles, keyed "col,row".
export function createBlockedTiles(placements: readonly ObstaclePlacement[]): ReadonlySet<string> {
  return new Set(placements.map((p) => tileKey(p.col, p.row)));
}

// Checks the layout and throws on the first problem, so a bad map fails at startup, not as a silent overlap (PRD 05 edge cases).
// Also checks that every open tile can be reached from the spawn point, so there are no walled-off pockets.
export function validateObstacles(placements: readonly ObstaclePlacement[], grid: GridSize, spawn: TileCoord): void {
  const blocked = new Set<string>();
  for (const p of placements) {
    if (p.col < 0 || p.col >= grid.cols || p.row < 0 || p.row >= grid.rows) {
      throw new Error(
        `Obstacle ${p.kind} at (${p.col}, ${p.row}) is outside the ${grid.cols}x${grid.rows} map. Fix config/training-ground.ts.`,
      );
    }
    const key = tileKey(p.col, p.row);
    if (blocked.has(key)) {
      throw new Error(`Two obstacles on tile (${p.col}, ${p.row}). Fix config/training-ground.ts.`);
    }
    blocked.add(key);
    if (p.col === spawn.col && p.row === spawn.row) {
      throw new Error(
        `Obstacle ${p.kind} is on the whelp's spawn tile (${spawn.col}, ${spawn.row}). Move it in config/training-ground.ts.`,
      );
    }
  }

  // Flood fill over open tiles from the spawn point. Any open tile it misses is walled off.
  const reached = new Set<string>([tileKey(spawn.col, spawn.row)]);
  const queue: TileCoord[] = [spawn];
  while (queue.length > 0) {
    const { col, row } = queue.shift()!;
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nc >= grid.cols || nr < 0 || nr >= grid.rows) continue;
      const key = tileKey(nc, nr);
      if (blocked.has(key) || reached.has(key)) continue;
      reached.add(key);
      queue.push({ col: nc, row: nr });
    }
  }

  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const key = tileKey(col, row);
      if (!blocked.has(key) && !reached.has(key)) {
        throw new Error(
          `Tile (${col}, ${row}) cannot be reached from the spawn point. Move an obstacle in config/training-ground.ts so it opens a path.`,
        );
      }
    }
  }
}

// True when the straight line from a to b passes through a blocked tile. Sampled every pixel, which is finer than a tile.
export function segmentHitsBlockedTile(a: Vec2, b: Vec2, tileSize: number, blocked: ReadonlySet<string>): boolean {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(dist));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (blocked.has(tileKey(Math.floor(x / tileSize), Math.floor(y / tileSize)))) return true;
  }
  return false;
}

// True when a square of half-size `half`, centred on `center`, overlaps a blocked tile.
// Touching an edge does not count, so the whelp can stand flush against an obstacle.
export function boxHitsBlockedTile(
  center: Vec2,
  half: number,
  tileSize: number,
  blocked: ReadonlySet<string>,
): boolean {
  const left = center.x - half;
  const right = center.x + half;
  const top = center.y - half;
  const bottom = center.y + half;

  for (let row = Math.floor(top / tileSize); row <= Math.floor(bottom / tileSize); row++) {
    for (let col = Math.floor(left / tileSize); col <= Math.floor(right / tileSize); col++) {
      if (!blocked.has(tileKey(col, row))) continue;
      const tileLeft = col * tileSize;
      const tileTop = row * tileSize;
      if (left < tileLeft + tileSize && right > tileLeft && top < tileTop + tileSize && bottom > tileTop) {
        return true;
      }
    }
  }
  return false;
}

// Centres of every open tile, in world pixels. The creature picks its roam targets from these, so it never aims into an obstacle.
export function openTileCentres(blocked: ReadonlySet<string>, grid: GridSize, tileSize: number): Vec2[] {
  const centres: Vec2[] = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      if (blocked.has(tileKey(col, row))) continue;
      centres.push({ x: col * tileSize + tileSize / 2, y: row * tileSize + tileSize / 2 });
    }
  }
  return centres;
}
