// Trial table and map data (Academy and Trials 07, REQ-81; extended by slice 09, REQ-84).
// One entry per Trial, each holding everything a run needs: name, description, map (size and obstacles),
// start tile, monster spawns, an optional boss spawn, one or more goals, and its reward items.
// No Phaser import, so state code can read it too. Checked at startup by validateTrials() in state/trials.ts.
// The training ground map is defined here alongside its TrialDef, so there is one place to edit it (slice 09).

export interface CreatureSpawn {
  // Tile in the grid.
  col: number;
  row: number;
  // The enemy type this creature spawns as (config/enemy-types.ts).
  type: string;
}

export interface Goal {
  // "defeat-all" or "defeat-boss".
  type: "defeat-all" | "defeat-boss";
}

export interface TrialMap {
  // The size of the map in tiles.
  cols: number;
  rows: number;
  // Obstacles on the map. Checked for placement and reachability at startup.
  obstacles: readonly { kind: string; col: number; row: number }[];
}

export interface TrialDef {
  id: string;
  name: string;
  description: string;
  // The map this Trial plays on: size and obstacles.
  map: TrialMap;
  // The tile where a defeated whelp respawns (slice 09, REQ-88).
  startTile: { col: number; row: number };
  // Monster spawns, one per creature (slice 09).
  creatureSpawns: readonly CreatureSpawn[];
  // At most one boss spawn (slice 10).
  boss: { col: number; row: number; type: string } | null;
  // One or more goals for this Trial (slice 09).
  goals: readonly Goal[];
  // Reward item IDs, given when all goals are met (slice 13).
  rewards: readonly string[];
}

// The training ground map definition, built from the constants the scene has always used (slice 09).
// This is also the map for the first TrialDef below, so there is one place to edit it.
export const TRAINING_GROUND = {
  name: "training ground",
  cols: 80,
  rows: 60,
  obstacles: [
    // A short wall north of the spawn point, with a gap either side.
    { kind: "wall" as const, col: 16, row: 10 },
    { kind: "wall" as const, col: 17, row: 10 },
    { kind: "wall" as const, col: 18, row: 10 },
    { kind: "wall" as const, col: 19, row: 10 },
    { kind: "wall" as const, col: 20, row: 10 },
    { kind: "wall" as const, col: 21, row: 10 },
    { kind: "wall" as const, col: 22, row: 10 },
    { kind: "wall" as const, col: 23, row: 10 },

    // A tree cluster in the north-west.
    { kind: "tree" as const, col: 6, row: 6 },
    { kind: "tree" as const, col: 7, row: 6 },
    { kind: "tree" as const, col: 6, row: 7 },

    // A tree pair in the south-east.
    { kind: "tree" as const, col: 32, row: 22 },
    { kind: "tree" as const, col: 33, row: 22 },

    // Rocks scattered in the south-west and east.
    { kind: "rock" as const, col: 9, row: 21 },
    { kind: "rock" as const, col: 10, row: 21 },
    { kind: "rock" as const, col: 25, row: 6 },
    { kind: "rock" as const, col: 34, row: 14 },
    { kind: "rock" as const, col: 35, row: 15 },
  ],
  start: { col: 20, row: 26 },
  respawn: { col: 20, row: 26 },
  creatureSpawns: [
    { col: 30, row: 8, type: "blob" },
    { col: 8, row: 14, type: "blob" },
    { col: 30, row: 22, type: "blob" },
    { col: 8, row: 24, type: "blob" },
  ],
  safe: false,
  doorTiles: [
    { col: 19, row: 3 },
    { col: 20, row: 3 },
  ],
};

// The Trials list, now a full config table (slice 09, REQ-84).
export const TRIALS: readonly TrialDef[] = [
  {
    id: "training-ground",
    name: "Training ground",
    description: "Fight the blobs roaming the open ground outside the Academy.",
    map: TRAINING_GROUND,
    startTile: { col: 20, row: 26 },
    creatureSpawns: [
      { col: 30, row: 8, type: "blob" },
      { col: 8, row: 14, type: "blob" },
      { col: 30, row: 22, type: "blob" },
      { col: 8, row: 24, type: "blob" },
    ],
    boss: null,
    goals: [{ type: "defeat-all" }],
    rewards: [],
  },
];
