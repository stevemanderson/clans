// Map validation and derived sizes (Academy and Trials 02, REQ-95; extended by Academy and Trials 03,
// REQ-75 and REQ-96). Pure functions with no Phaser import.
import type { DormRoom } from "../config/academy";
import { TILE_SIZE } from "../config/map";
import { MapDef, MapTile } from "../config/maps";
import { validateCreatureSpawns } from "./creature";
import { eightNeighbors } from "./fixtures";
import { createBlockedTiles, GridSize, TileCoord } from "./obstacles";
import { validateObstacles } from "./obstacles";

export function gridOf(map: MapDef): GridSize {
  return { cols: map.cols, rows: map.rows };
}

export function mapSizePx(map: MapDef): { width: number; height: number } {
  return { width: map.cols * TILE_SIZE, height: map.rows * TILE_SIZE };
}

function tileKey(t: MapTile): string {
  return `${t.col},${t.row}`;
}

// REQ-75: a dorm's spawn tile, the front door and the temporary door are never walls. The general reachability
// check in validateObstacles only catches a *sealed* room (its floor unreachable); it would not catch a doorway
// or spawn tile itself being walled over, since a walled tile is no longer an open tile to check.
function validateMapDoors(map: MapDef, blocked: ReadonlySet<string>): void {
  for (const dorm of map.dorms ?? []) {
    if (blocked.has(tileKey(dorm.spawn))) {
      throw new Error(`${map.name}: dorm ${dorm.owner + 1}'s spawn tile (${dorm.spawn.col}, ${dorm.spawn.row}) is walled over.`);
    }
  }
  for (const tile of map.frontDoor ?? []) {
    if (blocked.has(tileKey(tile))) {
      throw new Error(`${map.name}: the front door tile (${tile.col}, ${tile.row}) is walled over.`);
    }
  }
  for (const tile of map.doorTiles ?? []) {
    if (blocked.has(tileKey(tile))) {
      throw new Error(`${map.name}: the door tile (${tile.col}, ${tile.row}) is walled over.`);
    }
  }
}

// REQ-80: every ready-area tile sits inside the map and carries no obstacle, so the group can always gather
// there. Reachability follows from validateObstacles(), which already proves every open tile is reachable
// from the start tile once the area is open.
function validateReadyArea(map: MapDef, blocked: ReadonlySet<string>, grid: GridSize): void {
  for (const tile of map.readyArea ?? []) {
    if (tile.col < 0 || tile.col >= grid.cols || tile.row < 0 || tile.row >= grid.rows) {
      throw new Error(`${map.name}: the ready-area tile (${tile.col}, ${tile.row}) is outside the map.`);
    }
    if (blocked.has(tileKey(tile))) {
      throw new Error(`${map.name}: the ready-area tile (${tile.col}, ${tile.row}) is walled over.`);
    }
  }
}

// REQ-78, REQ-79: each dorm's bed and chest sit inside its own room, with at least one open tile among the
// eight around them, so the owning whelp always has somewhere to stand to use them. "Inside its own room"
// means one of that dorm's listed floor tiles (map.dorms[].tiles); a tile outside that list belongs to no
// room, or to a different one.
function validateDormFixture(
  mapName: string,
  dorm: DormRoom,
  kind: string,
  tile: MapTile,
  blocked: ReadonlySet<string>,
  grid: GridSize,
): void {
  const inRoom = dorm.tiles.some((t) => tileKey(t) === tileKey(tile));
  if (!inRoom) {
    throw new Error(`${mapName}: dorm ${dorm.owner + 1}'s ${kind} (${tile.col}, ${tile.row}) is outside its own room.`);
  }
  const reachable = eightNeighbors(tile).some(
    (n) => n.col >= 0 && n.col < grid.cols && n.row >= 0 && n.row < grid.rows && !blocked.has(tileKey(n)),
  );
  if (!reachable) {
    throw new Error(`${mapName}: dorm ${dorm.owner + 1}'s ${kind} (${tile.col}, ${tile.row}) has no open tile next to it.`);
  }
}

function validateMapFixtures(map: MapDef, blocked: ReadonlySet<string>, grid: GridSize): void {
  for (const dorm of map.dorms ?? []) {
    validateDormFixture(map.name, dorm, "bed", dorm.bed, blocked, grid);
    validateDormFixture(map.name, dorm, "chest", dorm.chest, blocked, grid);
  }
}

// Checks a map definition at startup (REQ-95): obstacles, reachability from the start tile, every creature
// spawn, (REQ-75) that no dorm's spawn tile or marked door tile is walled over, (REQ-78, REQ-79) that every
// dorm's bed and chest are inside its own room and reachable, and (REQ-80) that the ready area is inside the
// map and clear of obstacles. A safe map cannot have creature spawns. Every error names the map
// (Academy and Trials 02 edge cases), since every map shares these checks.
export function validateMap(map: MapDef): void {
  const grid = gridOf(map);
  validateObstacles(map.obstacles, grid, map.start, map.name);
  const blocked = createBlockedTiles(map.obstacles);
  validateMapDoors(map, blocked);
  validateMapFixtures(map, blocked, grid);
  validateReadyArea(map, blocked, grid);
  validateCreatureSpawns(map.creatureSpawns, grid, map.start, blocked, map.name);
  if (map.safe && map.creatureSpawns.length > 0) {
    throw new Error(`${map.name}: a safe map cannot have creature spawns.`);
  }
}

// True when every one of these tiles (one per joined whelp) sits in the zone, so the whole group is standing on
// a door together (REQ-96 edge cases: a door never fires for part of the group, or for nobody at all).
export function allInZone(tiles: readonly TileCoord[], zone: readonly MapTile[] | undefined): boolean {
  if (!zone || zone.length === 0 || tiles.length === 0) {
    return false;
  }
  const zoneSet = new Set(zone.map(tileKey));
  return tiles.every((t) => zoneSet.has(tileKey(t)));
}
