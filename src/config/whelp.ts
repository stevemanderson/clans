// Player whelp constants (PRD 02). No Phaser import, so state code can read them too.

// Stage label. Placeholder: the design document has the real names (see academy-poc.md, Open Questions).
export const WHELP_LABEL = "Whelp";

// Spawn point in tile coordinates. Must lie inside the map (MAP_COLS by MAP_ROWS, from config/map.ts).
// Placeholder position, to be tuned in playtesting. Centre of the 40 by 30 map.
export const WHELP_SPAWN_COL = 20;
export const WHELP_SPAWN_ROW = 15;

// Starting stats. Placeholders, to be tuned in playtesting.
export const WHELP_START_MAX_HP = 10;
export const WHELP_START_LEVEL = 1;
export const WHELP_START_XP = 0;
