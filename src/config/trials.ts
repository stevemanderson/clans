// The Trial table (Academy and Trials 09, REQ-84): everything a Trial run needs, one entry per Trial. The Trial
// select menu lists these in order (Academy and Trials 07, REQ-81). No Phaser import, so state code can read it
// too. Checked at startup by validateTrials() in state/trials.ts. A Trial is written here, or laid out in Tiled
// and imported into trials-imported.ts (references/documents/trials-in-tiled.md).
import { CREATURE_SPAWNS } from "./creature";
import type { MapCreatureSpawn, MapDef } from "./maps";
import { ObstaclePlacement, TRAINING_GROUND_OBSTACLES } from "./training-ground";
import { IMPORTED_TRIALS } from "./trials-imported";
import { WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "./whelp";

// The goal types a Trial can set (Academy and Trials 10, REQ-87): "defeat-all-monsters" is met when every monster and the
// boss (if any) is defeated; "defeat-the-boss" when the boss is defeated, so it needs a boss spawn.
export const TRIAL_GOAL_TYPES = ["defeat-all-monsters", "defeat-the-boss"] as const;
export type TrialGoalType = (typeof TRIAL_GOAL_TYPES)[number];

// The skill points a goal pays when its Trial does not say (Skill tree 01, REQ-TREE-1).
export const DEFAULT_GOAL_SKILL_POINTS = 1;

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
  // Optional: the skill points a goal pays, a whole number of 0 or more, once per whelp (Skill tree 01). A goal not named
  // pays DEFAULT_GOAL_SKILL_POINTS.
  skillPoints?: Readonly<Partial<Record<TrialGoalType, number>>>;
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

// ---- Five more Trials (placeholder maps, spawns and rewards, to be tuned in playtesting) ----

// A small seeded generator, so the scattered obstacles are the same on every load: no real randomness in the map data.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

// `count` trees and rocks at seeded tiles, none within `clear` tiles of any tile in `keepClear` or on one already taken.
function scatter(seed: number, cols: number, rows: number, count: number, keepClear: readonly { col: number; row: number }[], clear = 3): ObstaclePlacement[] {
  const next = seeded(seed);
  const taken = new Set<string>();
  const out: ObstaclePlacement[] = [];
  let attempts = 0;
  while (out.length < count && attempts < count * 50) {
    attempts++;
    const col = 1 + Math.floor(next() * (cols - 2));
    const row = 1 + Math.floor(next() * (rows - 2));
    const key = `${col},${row}`;
    if (taken.has(key) || keepClear.some((t) => Math.abs(t.col - col) <= clear && Math.abs(t.row - row) <= clear)) {
      continue;
    }
    taken.add(key);
    out.push({ kind: next() < 0.6 ? "tree" : "rock", col, row });
  }
  return out;
}

// A wall down one column (`col`) from the top to the bottom, with a gap at each row in `gapRows`.
function wallColumn(col: number, rows: number, gapRows: readonly number[]): ObstaclePlacement[] {
  return Array.from({ length: rows }, (_, row) => row).filter((row) => !gapRows.includes(row)).map((row) => ({ kind: "wall" as const, col, row }));
}

// A wall along one row (`row`) from the left to the right, with a gap at each column in `gapCols`.
function wallRow(row: number, cols: number, gapCols: readonly number[]): ObstaclePlacement[] {
  return Array.from({ length: cols }, (_, col) => col).filter((col) => !gapCols.includes(col)).map((col) => ({ kind: "wall" as const, col, row }));
}

const blobs = (tiles: ReadonlyArray<readonly [number, number]>): MapCreatureSpawn[] => tiles.map(([col, row]) => ({ col, row, type: "blob" }));
// A spawn of any type, for the Trials that mix the designer's monsters in with blobs (Monster abilities 02, REQ-MA-12).
const of = (type: string, col: number, row: number): MapCreatureSpawn => ({ col, row, type });
const brutes = (tiles: ReadonlyArray<readonly [number, number]>): MapCreatureSpawn[] => tiles.map(([col, row]) => ({ col, row, type: "brute" }));

// 1. An open yard with trees and rocks scattered through it, and six blobs.
const MOSSY_START = { col: 3, row: 20 };
const MOSSY_BLOBS = blobs([[14, 8], [20, 30], [28, 12], [34, 26], [42, 10], [44, 32]]);
export const MOSSY_YARD: MapDef = {
  name: "mossy yard",
  cols: 50,
  rows: 40,
  obstacles: scatter(11, 50, 40, 90, [MOSSY_START, ...MOSSY_BLOBS], 2),
  start: MOSSY_START,
  creatureSpawns: MOSSY_BLOBS,
  safe: false,
};

// 2. A bare field with a crowd of fourteen blobs.
export const BLOB_SWARM: MapDef = {
  name: "blob swarm",
  cols: 40,
  rows: 30,
  obstacles: [
    { kind: "rock", col: 14, row: 10 },
    { kind: "rock", col: 25, row: 20 },
    { kind: "tree", col: 20, row: 15 },
  ],
  start: { col: 3, row: 15 },
  creatureSpawns: blobs([[12, 5], [12, 15], [12, 25], [18, 8], [18, 22], [24, 5], [24, 14], [24, 26], [30, 9], [30, 20], [34, 4], [34, 15], [34, 26], [37, 12]]),
  safe: false,
};

// 3. A wall with two gaps splits the field. Two brutes, two blobs, a Drupal and a Chack wait behind it.
export const TWIN_BRUTES: MapDef = {
  name: "twin brutes",
  cols: 50,
  rows: 30,
  obstacles: [...wallColumn(22, 30, [6, 7, 22, 23]), { kind: "rock", col: 10, row: 14 }, { kind: "tree", col: 12, row: 22 }, { kind: "tree", col: 36, row: 12 }],
  start: { col: 4, row: 15 },
  creatureSpawns: [...blobs([[28, 25], [40, 8]]), of("drupal", 28, 5), of("chack", 40, 22), ...brutes([[34, 10], [34, 20]])],
  safe: false,
};

// 4. A winding path: three walls, each with a gap at the opposite end to the one before. The boss waits at the far end.
export const WINDING_PATH: MapDef = {
  name: "winding path",
  cols: 40,
  rows: 40,
  obstacles: [...wallRow(10, 40, [36, 37, 38]), ...wallRow(20, 40, [1, 2, 3]), ...wallRow(30, 40, [36, 37, 38])],
  start: { col: 3, row: 4 },
  creatureSpawns: [...blobs([[20, 5], [20, 35]]), of("vazeen", 12, 15), of("tolpead", 28, 25)],
  safe: false,
};

// 5. Two walls, three rooms: blobs and four of the designer's monsters, a brute in the second, and the boss in the last.
export const BRUTE_GAUNTLET: MapDef = {
  name: "brute's gauntlet",
  cols: 60,
  rows: 30,
  obstacles: [...wallColumn(18, 30, [14, 15, 16]), ...wallColumn(38, 30, [5, 6, 7]), { kind: "rock", col: 28, row: 15 }, { kind: "tree", col: 48, row: 20 }],
  start: { col: 3, row: 15 },
  creatureSpawns: [...blobs([[9, 6], [32, 15]]), of("floss", 9, 24), of("dexin", 14, 15), of("crackle", 26, 8), of("gaul", 26, 22), ...brutes([[30, 12]])],
  safe: false,
};

// The Trials written in code.
export const HAND_TRIALS: readonly TrialDef[] = [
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
  {
    id: "mossy-yard",
    name: "Mossy yard",
    description: "Clear the blobs hiding among the trees and rocks.",
    map: MOSSY_YARD,
    goals: ["defeat-all-monsters"],
    rewardItems: [{ item: "whelp-scale", count: 8 }, { item: "wooden-shield", count: 1 }],
    shopRestock: { gold: 60, items: [{ item: "wooden-shield", count: 1 }] },
  },
  {
    id: "blob-swarm",
    name: "Blob swarm",
    description: "Fourteen blobs on open ground. Do not get surrounded.",
    map: BLOB_SWARM,
    goals: ["defeat-all-monsters"],
    rewardItems: [{ item: "whelp-scale", count: 12 }, { item: "leather-cap", count: 1 }],
    shopRestock: { gold: 80, items: [{ item: "leather-cap", count: 1 }] },
  },
  {
    id: "twin-brutes",
    name: "Twin brutes",
    description: "Slip through the wall and defeat two brutes and the monsters with them.",
    map: TWIN_BRUTES,
    goals: ["defeat-all-monsters"],
    rewardItems: [{ item: "pike", count: 1 }, { item: "whelp-scale", count: 10 }, { item: "leather-leggings", count: 1 }],
    shopRestock: { gold: 120, items: [{ item: "leather-leggings", count: 1 }] },
  },
  {
    id: "winding-path",
    name: "Winding path",
    description: "Follow the winding path past the monsters and defeat the Brute at its end.",
    map: WINDING_PATH,
    boss: { col: 34, row: 35, type: "brute" },
    goals: ["defeat-the-boss"],
    rewardItems: [{ item: "bow", count: 1 }, { item: "whelp-scale", count: 10 }, { item: "leather-boots", count: 1 }],
    shopRestock: { gold: 140, items: [{ item: "bow", count: 1 }] },
  },
  {
    id: "brute-gauntlet",
    name: "Brute's gauntlet",
    description: "Fight through three rooms: clear every monster and defeat the Brute at the end.",
    map: BRUTE_GAUNTLET,
    boss: { col: 52, row: 15, type: "brute" },
    goals: ["defeat-all-monsters", "defeat-the-boss"],
    rewardItems: [{ item: "sword", count: 1 }, { item: "whelp-scale", count: 15 }, { item: "leather-vest", count: 1 }, { item: "frost-shield", count: 1 }],
    shopRestock: { gold: 200, items: [{ item: "frost-shield", count: 1 }] },
  },
];

// Every Trial: the hand-written ones, then the imported ones, which the importer has already sorted (REQ-TILED-7).
export const TRIALS: readonly TrialDef[] = [...HAND_TRIALS, ...IMPORTED_TRIALS];
