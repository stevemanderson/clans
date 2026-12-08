// Map validation and derived sizes (Academy and Trials 02, REQ-95; extended by Academy and Trials 03,
// REQ-75). Pure functions with no Phaser import.
import type { DormRoom } from "../config/academy";
import { TILE_SIZE } from "../config/map";
import { MapDef, MapTile } from "../config/maps";
import { validateCreatureSpawns } from "./creature";
import { eightNeighbors } from "./fixtures";
import { createBlockedTiles, GridSize } from "./obstacles";
import { mapSolids } from "./props";
import { GROUND_TILE_COUNT } from "../config/ground";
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

// REQ-75: a dorm's spawn tile and the front door are never walls. The general reachability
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

// Shop 02, REQ-104: the shopkeeper stands inside the map on its own "shopkeeper" obstacle, outside every dorm room
// and the ready area, with at least one open tile next to it so any whelp can reach it.
function validateShopkeeper(map: MapDef, blocked: ReadonlySet<string>, grid: GridSize): void {
  const tile = map.shopkeeper;
  if (!tile) {
    return;
  }
  const at = `${map.name}: the shopkeeper (${tile.col}, ${tile.row})`;
  if (tile.col < 0 || tile.col >= grid.cols || tile.row < 0 || tile.row >= grid.rows) {
    throw new Error(`${at} is outside the map.`);
  }
  if (!map.obstacles.some((o) => o.kind === "shopkeeper" && o.col === tile.col && o.row === tile.row)) {
    throw new Error(`${at} has no "shopkeeper" obstacle on its tile. Add one to the map's obstacles.`);
  }
  const dorm = (map.dorms ?? []).find((d) => d.tiles.some((t) => tileKey(t) === tileKey(tile)));
  if (dorm) {
    throw new Error(`${at} is inside dorm ${dorm.owner + 1}. Put it in the main hall.`);
  }
  if ((map.readyArea ?? []).some((t) => tileKey(t) === tileKey(tile))) {
    throw new Error(`${at} is in the ready area.`);
  }
  const reachable = eightNeighbors(tile).some(
    (n) => n.col >= 0 && n.col < grid.cols && n.row >= 0 && n.row < grid.rows && !blocked.has(tileKey(n)),
  );
  if (!reachable) {
    throw new Error(`${at} has no open tile next to it.`);
  }
}

// Checks a map definition at startup (REQ-95): obstacles, reachability from the start tile, every creature
// spawn, (REQ-75) that no dorm's spawn tile or marked door tile is walled over, (REQ-78, REQ-79) that every
// dorm's bed and chest are inside its own room and reachable, and (REQ-80) that the ready area is inside the
// map and clear of obstacles, and (Shop 02, REQ-104) that the shopkeeper is in the hall and reachable.
// A safe map cannot have creature spawns. Every error names the map
// (Academy and Trials 02 edge cases), since every map shares these checks.
export function validateMap(map: MapDef): void {
  if (map.ground) {
    if (map.ground.length !== map.cols * map.rows) {
      throw new Error(`${map.name}: its ground has ${map.ground.length} tiles; a ${map.cols}x${map.rows} map needs ${map.cols * map.rows}.`);
    }
    const unknown = map.ground.find((t) => !Number.isInteger(t) || t < 0 || t > GROUND_TILE_COUNT);
    if (unknown !== undefined) {
      throw new Error(`${map.name}: its ground uses tile ${unknown}; the field set has 1 to ${GROUND_TILE_COUNT}, and 0 for none.`);
    }
  }
  const grid = gridOf(map);
  validateObstacles(mapSolids(map), grid, map.start, map.name);
  const blocked = createBlockedTiles(mapSolids(map));
  validateMapDoors(map, blocked);
  validateMapFixtures(map, blocked, grid);
  validateReadyArea(map, blocked, grid);
  validateShopkeeper(map, blocked, grid);
  validateCreatureSpawns(map.creatureSpawns, grid, map.start, blocked, map.name);
  if (map.safe && map.creatureSpawns.length > 0) {
    throw new Error(`${map.name}: a safe map cannot have creature spawns.`);
  }
}
