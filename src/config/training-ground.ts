// Training ground obstacles (PRD 05). This list is the one map definition: change it here, not in code.
// No Phaser import, so the state rules can read it too.

export type ObstacleKind = "wall" | "tree" | "rock" | "bed" | "chest" | "shopkeeper";

// One obstacle occupies one whole tile, in tile coordinates (see config/trials.ts for the training ground's grid size).
export interface ObstaclePlacement {
  kind: ObstacleKind;
  col: number;
  row: number;
}

// Placeholder layout, to be redrawn by the designer (PRD 05, open questions).
// Checked at startup by validateObstacles() in state/obstacles.ts: no tile twice, none on the spawn tile,
// and every open tile reachable from the spawn.
export const TRAINING_GROUND_OBSTACLES: readonly ObstaclePlacement[] = [
  // A short wall north of the spawn point, with a gap either side.
  { kind: "wall", col: 16, row: 10 },
  { kind: "wall", col: 17, row: 10 },
  { kind: "wall", col: 18, row: 10 },
  { kind: "wall", col: 19, row: 10 },
  { kind: "wall", col: 20, row: 10 },
  { kind: "wall", col: 21, row: 10 },
  { kind: "wall", col: 22, row: 10 },
  { kind: "wall", col: 23, row: 10 },

  // A tree cluster in the north-west.
  { kind: "tree", col: 6, row: 6 },
  { kind: "tree", col: 7, row: 6 },
  { kind: "tree", col: 6, row: 7 },

  // A tree pair in the south-east.
  { kind: "tree", col: 32, row: 22 },
  { kind: "tree", col: 33, row: 22 },

  // Rocks scattered in the south-west and east.
  { kind: "rock", col: 9, row: 21 },
  { kind: "rock", col: 10, row: 21 },
  { kind: "rock", col: 25, row: 6 },
  { kind: "rock", col: 34, row: 14 },
  { kind: "rock", col: 35, row: 15 },
];
