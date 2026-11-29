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

// XP needed to reach the next level, for the HUD's XP bar. Placeholder: one value until PRD 08 sets the thresholds.
export const WHELP_XP_TO_NEXT_LEVEL = 100;

// Sprite size in pixels, square. The movement bounds use it so the whole sprite stays inside the map.
export const WHELP_SIZE = 12;

// Movement speed in pixels per second. Placeholder, to be tuned in playtesting (PRD 03, open questions).
export const WHELP_MOVE_SPEED = 60;
