// Map definitions (Academy and Trials 02, REQ-95): one scene runs any map, built from this data.
// No Phaser import, so state code can read it too. Checked at startup by validateMap() in state/maps.ts.
import { ACADEMY_COLS, ACADEMY_DORMS, ACADEMY_FRONT_DOOR, ACADEMY_OBSTACLES, ACADEMY_READY_AREA, ACADEMY_ROWS } from "./academy";
import type { DormRoom } from "./academy";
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
  // Four dorm rooms, one per joinable whelp, by join order (Academy and Trials 03, REQ-76). Only the Academy has these.
  dorms?: readonly DormRoom[];
  // The marked opening in the outer wall (REQ-75).
  frontDoor?: readonly MapTile[];
  // The ready area just inside the front door (Academy and Trials 06, REQ-80): a whelp standing with its
  // centre on one of these tiles is ready, and its HUD strip shows it. Only the Academy has this.
  readyArea?: readonly MapTile[];
  // A few tiles that move the whole joined group to the other map, once every joined whelp is up and standing
  // on them (REQ-96): the training ground's temporary exit back to the dorm rooms. Temporary: removed once a
  // completed Trial returns the group on its own (slice 10). The Academy's own temporary door (slice 03) was
  // removed once the front door itself started a Trial (Academy and Trials 07).
  doorTiles?: readonly MapTile[];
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
  // The temporary exit back to the Academy's dorm rooms (Academy and Trials 03, REQ-96), clear of obstacles.
  doorTiles: [
    { col: 19, row: 3 },
    { col: 20, row: 3 },
  ],
};

// The Academy (Academy and Trials 03, REQ-74..77): a safe hub with four dorm rooms and a front door,
// placeholder layout (src/config/academy.ts). Each joined whelp starts, and returns from the training ground,
// on its own dorm room's spawn tile. The front door itself starts a Trial once every whelp is ready (Academy
// and Trials 07, REQ-81), so this map carries no doorTiles of its own.
export const ACADEMY: MapDef = {
  name: "academy",
  cols: ACADEMY_COLS,
  rows: ACADEMY_ROWS,
  obstacles: ACADEMY_OBSTACLES,
  start: ACADEMY_DORMS[0].spawn,
  respawn: ACADEMY_DORMS[0].spawn,
  creatureSpawns: [],
  safe: true,
  dorms: ACADEMY_DORMS,
  frontDoor: ACADEMY_FRONT_DOOR,
  readyArea: ACADEMY_READY_AREA,
};
