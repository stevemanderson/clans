// The Trial table (Academy and Trials 09, REQ-84): everything a Trial run needs, one entry per Trial. The Trial
// select menu lists these in order (Academy and Trials 07, REQ-81). No Phaser import, so state code can read it
// too. Checked at startup by validateTrials() in state/trials.ts.
import { CREATURE_SPAWNS } from "./creature";
import type { MapCreatureSpawn, MapDef } from "./maps";
import { TRAINING_GROUND_OBSTACLES } from "./training-ground";
import { WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "./whelp";

// The goal types a Trial can set. Slice 10 acts on them: "defeat-all-monsters" is met when every monster and the
// boss (if any) is defeated; "defeat-the-boss" when the boss is defeated, so it needs a boss spawn.
export const TRIAL_GOAL_TYPES = ["defeat-all-monsters", "defeat-the-boss"] as const;
export type TrialGoalType = (typeof TRIAL_GOAL_TYPES)[number];

// One reward: an item id from config/items.ts and how many of it. Slice 13 gives them out.
export interface TrialReward {
  item: string;
  count: number;
}

// One Trial. Its map (slice 02's map definition) holds the size and obstacles, the start tile (`map.start`) and the
// monster spawns (`map.creatureSpawns`), so the map checks cover them. A Trial's map has no gate: a defeated whelp
// respawns at the start tile (REQ-88).
export interface TrialDef {
  id: string;
  name: string;
  description: string;
  map: MapDef;
  // At most one boss. It spawns with the monsters; slice 10 acts on it.
  boss?: MapCreatureSpawn;
  // One or more.
  goals: readonly TrialGoalType[];
  rewardItems: readonly TrialReward[];
}

// The training ground (PRD 01 and 05), the first Trial's map. Its layout and monsters are unchanged by the move into
// this table. Named here, not read back as TRIALS[0].map, so reordering the table cannot swap the map under it.
export const TRAINING_GROUND: MapDef = {
  name: "training ground",
  // Doubled for same-screen-multiplayer-02 (was 40 by 30), so the shared camera has room to zoom out. Placeholder size.
  cols: 80,
  rows: 60,
  obstacles: TRAINING_GROUND_OBSTACLES,
  start: { col: WHELP_SPAWN_COL, row: WHELP_SPAWN_ROW },
  creatureSpawns: CREATURE_SPAWNS,
  safe: false,
  // The temporary exit back to the Academy's dorm rooms (Academy and Trials 03, REQ-96), clear of obstacles.
  // Removed once slice 10 ends a run on its own.
  doorTiles: [
    { col: 19, row: 3 },
    { col: 20, row: 3 },
  ],
};

export const TRIALS: readonly TrialDef[] = [
  {
    id: "training-ground",
    name: "Training ground",
    description: "Fight the blobs roaming the open ground outside the Academy.",
    map: TRAINING_GROUND,
    goals: ["defeat-all-monsters"],
    rewardItems: [],
  },
];
