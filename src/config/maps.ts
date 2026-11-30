// Map definitions (Academy and Trials 02, REQ-95): one scene runs any map, built from this data.
// No Phaser import, so state code can read it too. Checked at startup by validateMap() in state/maps.ts.
import { CREATURE_SPAWNS } from "./creature";
import { ObstaclePlacement, TRAINING_GROUND_OBSTACLES } from "./training-ground";
import { WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "./whelp";

export interface MapTile {
  col: number;
  row: number;
}

export interface MapCreatureSpawn {
  col: number;
  row: number;
  type: string;
}

// One map the world scene can run: its size, obstacles, start tile, respawn tile (today's "gate"),
// creature spawns, and whether it is safe. A safe map has no creatures and no loot, and the attack
// input does nothing on it (slice 03, the Academy hub, is the first to set this true).
export interface MapDef {
  name: string;
  cols: number;
  rows: number;
  obstacles: readonly ObstaclePlacement[];
  start: MapTile;
  respawn: MapTile;
  creatureSpawns: readonly MapCreatureSpawn[];
  safe: boolean;
}

// The training ground (PRD 01 and 05), as one definition. Built from the constants it has always used;
// its values don't change (Academy and Trials 02, scope).
export const TRAINING_GROUND: MapDef = {
  name: "training ground",
  // Doubled for same-screen-multiplayer-02 (was 40 by 30), so the shared camera has room to zoom out. Placeholder size.
  cols: 80,
  rows: 60,
  obstacles: TRAINING_GROUND_OBSTACLES,
  start: { col: WHELP_SPAWN_COL, row: WHELP_SPAWN_ROW },
  // The gate: where a defeated or newly joined whelp appears (PRD 07). A blocked tile is fine, because
  // the respawn takes the nearest free tile (state/players.ts, gateSpawnTile).
  respawn: { col: 20, row: 26 },
  creatureSpawns: CREATURE_SPAWNS,
  safe: false,
};
