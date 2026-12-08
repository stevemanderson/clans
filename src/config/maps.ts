// Map definitions (Academy and Trials 02, REQ-95): one scene runs any map, built from this data.
// No Phaser import, so state code can read it too. Checked at startup by validateMap() in state/maps.ts.
import { ACADEMY_COLS, ACADEMY_DORMS, ACADEMY_FRONT_DOOR, ACADEMY_OBSTACLES, ACADEMY_READY_AREA, ACADEMY_ROWS, ACADEMY_SHOPKEEPER } from "./academy";
import type { DormRoom } from "./academy";
import type { GroundTiles } from "./ground";
import type { PropPlacement } from "./props";
import type { ObstaclePlacement } from "./training-ground";

export interface MapTile {
  col: number;
  row: number;
}

export interface MapCreatureSpawn {
  col: number;
  row: number;
  type: string;
}

// One map the world scene can run: its size, obstacles, start tile, respawn tile (the "gate"),
// creature spawns, and whether it is safe. A safe map has no creatures and no loot, and the attack
// input does nothing on it (slice 03, the Academy hub, is the first to set this true).
export interface MapDef {
  name: string;
  cols: number;
  rows: number;
  obstacles: readonly ObstaclePlacement[];
  // Drawings larger than a tile that block some tiles (Map props, REQ-PROP-2).
  props?: readonly PropPlacement[];
  // Painted ground, for looks only (Ground tiles, REQ-GROUND-2).
  ground?: GroundTiles;
  start: MapTile;
  // Where a defeated whelp returns outside a Trial. A Trial's map leaves it out: there a whelp returns to the start
  // tile (Academy and Trials 09, REQ-88). The training ground's own gate went with its move into config/trials.ts.
  respawn?: MapTile;
  creatureSpawns: readonly MapCreatureSpawn[];
  safe: boolean;
  // Four dorm rooms, one per joinable whelp, by join order (Academy and Trials 03, REQ-76). Only the Academy has these.
  dorms?: readonly DormRoom[];
  // The marked opening in the outer wall (REQ-75).
  frontDoor?: readonly MapTile[];
  // The ready area just inside the front door (Academy and Trials 06, REQ-80): a whelp standing with its
  // centre on one of these tiles is ready, and its HUD strip shows it. Only the Academy has this.
  readyArea?: readonly MapTile[];
  // The shopkeeper's tile (Shop 02, REQ-104). It must also be in `obstacles`, as kind "shopkeeper", so it blocks
  // movement. Only the Academy has one.
  shopkeeper?: MapTile;
}

// The Academy (Academy and Trials 03, REQ-74..77): a safe hub with four dorm rooms and a front door,
// placeholder layout (src/config/academy.ts). Each joined whelp starts, and returns from a completed Trial
// (Academy and Trials 10, REQ-87), on its own dorm room's spawn tile. The front door itself starts a Trial once
// every whelp is ready (Academy and Trials 07, REQ-81).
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
  shopkeeper: ACADEMY_SHOPKEEPER,
};
