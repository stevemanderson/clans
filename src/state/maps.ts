// Map validation and derived sizes (Academy and Trials 02, REQ-95). Pure functions with no Phaser import.
import { TILE_SIZE } from "../config/map";
import { MapDef } from "../config/maps";
import { validateCreatureSpawns } from "./creature";
import { createBlockedTiles, GridSize } from "./obstacles";
import { validateObstacles } from "./obstacles";

export function gridOf(map: MapDef): GridSize {
  return { cols: map.cols, rows: map.rows };
}

export function mapSizePx(map: MapDef): { width: number; height: number } {
  return { width: map.cols * TILE_SIZE, height: map.rows * TILE_SIZE };
}

// Checks a map definition at startup (REQ-95): obstacles, reachability from the start tile, and every
// creature spawn. A safe map cannot have creature spawns. Every error names the map (Academy and Trials
// 02 edge cases), since every map shares these checks.
export function validateMap(map: MapDef): void {
  const grid = gridOf(map);
  validateObstacles(map.obstacles, grid, map.start, map.name);
  const blocked = createBlockedTiles(map.obstacles);
  validateCreatureSpawns(map.creatureSpawns, grid, map.start, blocked, map.name);
  if (map.safe && map.creatureSpawns.length > 0) {
    throw new Error(`${map.name}: a safe map cannot have creature spawns.`);
  }
}
