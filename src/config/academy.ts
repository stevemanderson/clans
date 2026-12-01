// Academy hub map data (Academy and Trials 03, REQ-74..77). Placeholder layout, to be redrawn by the
// designer (PRD scope, open questions). No Phaser import, so state code can read it too.
import type { MapTile } from "./maps";
import { ObstaclePlacement } from "./training-ground";

export const ACADEMY_COLS = 24;
export const ACADEMY_ROWS = 18;

// One dorm room, owned by the player who joined at `owner` (0-based, REQ-76).
export interface DormRoom {
  owner: number;
  // Every open floor tile in the room, for its placeholder floor colour.
  tiles: readonly MapTile[];
  // Where that room's whelp appears, on game start and whenever the group returns from the training ground.
  spawn: MapTile;
  // Where that room's bed sits (Academy and Trials 04, REQ-78): the owning whelp's confirm input next to it
  // (any of the eight tiles around it) restores full HP. It blocks movement, like any obstacle.
  bed: MapTile;
  // Where that room's chest sits (Academy and Trials 05, REQ-79): the owning whelp's confirm input next to it
  // opens the chest page. It blocks movement, like any obstacle.
  chest: MapTile;
}

// Every wall tile of a rectangle's perimeter, skipping any tile in `gaps` (a doorway).
function wallRing(colMin: number, colMax: number, rowMin: number, rowMax: number, gaps: readonly MapTile[]): ObstaclePlacement[] {
  const skip = new Set(gaps.map((g) => `${g.col},${g.row}`));
  const tiles: ObstaclePlacement[] = [];
  const add = (col: number, row: number): void => {
    if (!skip.has(`${col},${row}`)) tiles.push({ kind: "wall", col, row });
  };
  for (let col = colMin; col <= colMax; col++) {
    add(col, rowMin);
    add(col, rowMax);
  }
  for (let row = rowMin + 1; row <= rowMax - 1; row++) {
    add(colMin, row);
    add(colMax, row);
  }
  return tiles;
}

// Every floor tile of a rectangle's interior, for a dorm room's placeholder floor colour.
function floor(colMin: number, colMax: number, rowMin: number, rowMax: number): MapTile[] {
  const tiles: MapTile[] = [];
  for (let row = rowMin; row <= rowMax; row++) {
    for (let col = colMin; col <= colMax; col++) {
      tiles.push({ col, row });
    }
  }
  return tiles;
}

// The front door: a gap in the south outer wall, centred (REQ-75).
export const ACADEMY_FRONT_DOOR: readonly MapTile[] = [
  { col: 11, row: ACADEMY_ROWS - 1 },
  { col: 12, row: ACADEMY_ROWS - 1 },
];

// The ready area (Academy and Trials 06, REQ-80): open hallway tiles just inside the front door, centred on
// it and wide enough for four whelps with room to spare. A whelp standing with its centre on one of these
// tiles is ready; the group's readiness drives slice 07's Trial select menu.
export const ACADEMY_READY_AREA: readonly MapTile[] = floor(9, 14, 16, 16);

// Each dorm room's doorway into the central hallway: a two-tile gap in its wall ring.
const DORM1_GAP: readonly MapTile[] = [
  { col: 3, row: 5 },
  { col: 4, row: 5 },
];
const DORM2_GAP: readonly MapTile[] = [
  { col: 19, row: 5 },
  { col: 20, row: 5 },
];
const DORM3_GAP: readonly MapTile[] = [
  { col: 3, row: 12 },
  { col: 4, row: 12 },
];
const DORM4_GAP: readonly MapTile[] = [
  { col: 19, row: 12 },
  { col: 20, row: 12 },
];

// Four dorm rooms, one per joinable whelp, by join order (REQ-76): two along the top, two along the bottom,
// each opening onto the central hallway that leads to the front door.
export const ACADEMY_DORMS: readonly DormRoom[] = [
  { owner: 0, tiles: floor(2, 5, 2, 4), spawn: { col: 3, row: 3 }, bed: { col: 5, row: 3 }, chest: { col: 2, row: 3 } },
  { owner: 1, tiles: floor(18, 21, 2, 4), spawn: { col: 19, row: 3 }, bed: { col: 21, row: 3 }, chest: { col: 18, row: 3 } },
  { owner: 2, tiles: floor(2, 5, 13, 15), spawn: { col: 3, row: 14 }, bed: { col: 5, row: 14 }, chest: { col: 2, row: 14 } },
  { owner: 3, tiles: floor(18, 21, 13, 15), spawn: { col: 19, row: 14 }, bed: { col: 21, row: 14 }, chest: { col: 18, row: 14 } },
];

// The shopkeeper (Shop 02, REQ-104): in the main hall, outside the dorm rooms and clear of the ready area. Any
// whelp's confirm input next to it (any of the eight tiles around it) opens the shop page. It blocks movement.
export const ACADEMY_SHOPKEEPER: MapTile = { col: 11, row: 3 };

// Walls: the outer boundary (with the front door gap) and each dorm room's ring (with its doorway gap), plus
// each dorm's bed (Academy and Trials 04, REQ-78) and chest (Academy and Trials 05, REQ-79), which block
// movement like any other obstacle. Checked at startup by validateMap() in state/maps.ts: every dorm and the
// front door reachable, neither a dorm's spawn tile nor a door tile walled over, and each bed and chest inside
// its own room with an open tile next to it.
export const ACADEMY_OBSTACLES: readonly ObstaclePlacement[] = [
  ...wallRing(0, ACADEMY_COLS - 1, 0, ACADEMY_ROWS - 1, ACADEMY_FRONT_DOOR),
  ...wallRing(1, 6, 1, 5, DORM1_GAP),
  ...wallRing(17, 22, 1, 5, DORM2_GAP),
  ...wallRing(1, 6, 12, 16, DORM3_GAP),
  ...wallRing(17, 22, 12, 16, DORM4_GAP),
  ...ACADEMY_DORMS.map((dorm): ObstaclePlacement => ({ kind: "bed", col: dorm.bed.col, row: dorm.bed.row })),
  ...ACADEMY_DORMS.map((dorm): ObstaclePlacement => ({ kind: "chest", col: dorm.chest.col, row: dorm.chest.row })),
  { kind: "shopkeeper", col: ACADEMY_SHOPKEEPER.col, row: ACADEMY_SHOPKEEPER.row },
];
