// The Trial table (Academy and Trials 09, REQ-84): everything a Trial run needs, one entry per Trial. The Trial
// select menu lists these in order (Academy and Trials 07, REQ-81). No Phaser import, so state code can read it
// too. Checked at startup by validateTrials() in state/trials.ts.
import { CREATURE_SPAWNS } from "./creature";
import type { MapCreatureSpawn, MapDef } from "./maps";
import { ObstaclePlacement, TRAINING_GROUND_OBSTACLES } from "./training-ground";
import { WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "./whelp";

// The goal types a Trial can set (Academy and Trials 10, REQ-87): "defeat-all-monsters" is met when every monster and the
// boss (if any) is defeated; "defeat-the-boss" when the boss is defeated, so it needs a boss spawn.
export const TRIAL_GOAL_TYPES = ["defeat-all-monsters", "defeat-the-boss"] as const;
export type TrialGoalType = (typeof TRIAL_GOAL_TYPES)[number];

// One reward: an item id from config/items.ts and how many of it. Each player gets every reward the first time the
// group completes the Trial (Academy and Trials 13, REQ-91; giveTrialRewards() in state/rewards.ts).
export interface TrialReward {
  item: string;
  count: number;
}

// What a completed Trial adds to the shop (Shop 03, REQ-109): gold for the shopkeeper, and items for its stock, listed
// like reward items. Added on every completion, not only the first (restockShop() in state/shop.ts).
export interface ShopRestock {
  // A whole number of 0 or more.
  gold: number;
  items: readonly TrialReward[];
}

// One Trial. Its map (slice 02's map definition) holds the size and obstacles, the start tile (`map.start`) and the
// monster spawns (`map.creatureSpawns`), so the map checks cover them. A Trial's map has no gate: a defeated whelp
// respawns at the start tile (REQ-88).
export interface TrialDef {
  id: string;
  name: string;
  description: string;
  map: MapDef;
  // At most one boss. It spawns with the monsters and counts toward "defeat-all-monsters" (REQ-87).
  boss?: MapCreatureSpawn;
  // One or more.
  goals: readonly TrialGoalType[];
  rewardItems: readonly TrialReward[];
  // Optional: what each completed run adds to the shop. A Trial without one changes nothing there.
  shopRestock?: ShopRestock;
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
};

// The den's dividing wall: one column of wall tiles from top to bottom, with a three-tile gap in the middle.
const DEN_WALL_COL = 20;
const DEN_GAP_ROWS = [14, 15, 16];
const DEN_OBSTACLES: readonly ObstaclePlacement[] = [
  ...Array.from({ length: 30 }, (_, row) => row)
    .filter((row) => !DEN_GAP_ROWS.includes(row))
    .map((row) => ({ kind: "wall" as const, col: DEN_WALL_COL, row })),
  { kind: "rock", col: 10, row: 10 },
  { kind: "rock", col: 11, row: 20 },
  { kind: "tree", col: 30, row: 6 },
  { kind: "tree", col: 31, row: 24 },
];

// The second Trial's map (Academy and Trials 10, REQ-85): an open field on the west, a wall with one gap, and the
// boss's den on the east. Placeholder layout, to be redrawn in playtesting.
export const BRUTE_DEN: MapDef = {
  name: "brute's den",
  cols: 40,
  rows: 30,
  obstacles: DEN_OBSTACLES,
  start: { col: 4, row: 15 },
  creatureSpawns: [
    { col: 12, row: 6, type: "blob" },
    { col: 12, row: 24, type: "blob" },
    { col: 27, row: 9, type: "blob" },
  ],
  safe: false,
};

export const TRIALS: readonly TrialDef[] = [
  {
    id: "training-ground",
    name: "Training ground",
    description: "Fight the blobs roaming the open ground outside the Academy.",
    map: TRAINING_GROUND,
    goals: ["defeat-all-monsters"],
    // Placeholder rewards for playtesting (Academy and Trials 13, open question).
    // The Frost shield (Status effects 03, placeholder) so a shield can be had before the shop exists.
    rewardItems: [
      { item: "whelp-scale", count: 5 },
      { item: "frost-shield", count: 1 },
    ],
    // Placeholder restock for playtesting (Shop 03, open question).
    shopRestock: { gold: 50, items: [{ item: "sword", count: 1 }] },
  },
  {
    id: "brute-den",
    name: "Brute's den",
    description: "Get past the wall and defeat the Brute in its den.",
    map: BRUTE_DEN,
    boss: { col: 33, row: 15, type: "brute" },
    goals: ["defeat-the-boss"],
    // Placeholder rewards for playtesting (Academy and Trials 13, open question).
    rewardItems: [
      { item: "pike", count: 1 },
      { item: "whelp-scale", count: 10 },
      // Status effects 03, placeholder: the leather set.
      { item: "leather-cap", count: 1 },
      { item: "leather-vest", count: 1 },
      { item: "leather-leggings", count: 1 },
      { item: "leather-boots", count: 1 },
    ],
    shopRestock: { gold: 150, items: [{ item: "pike", count: 1 }] },
  },
];
