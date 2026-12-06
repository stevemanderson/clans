// Player whelp constants (PRD 02). No Phaser import, so state code can read them too.

// Spawn point in tile coordinates: the training ground's start tile (config/trials.ts, Academy and Trials 09).
// Placeholder position, to be tuned in playtesting. Centre of the 40 by 30 map it was first placed on.
export const WHELP_SPAWN_COL = 20;
export const WHELP_SPAWN_ROW = 15;

// Starting level and XP. Placeholders, to be tuned in playtesting. The starting stats are in config/stats.ts (PRD 11).
export const WHELP_START_LEVEL = 1;
export const WHELP_START_XP = 0;

// Sprite size in pixels, square. The movement bounds use it so the whole sprite stays inside the map.
export const WHELP_SIZE = 12;

// Movement in pixels per second for each point of the Speed stat (PRD 15, REQ-50). Speed 10 at 6 is 60 pixels per second, the speed of PRD 03.
// Placeholder, to be tuned in playtesting (PRD 03 and PRD 15, open questions).
export const WHELP_PX_PER_SPEED_POINT = 6;

// The distance in pixels the whelp walks for each frame of its four-frame walk (Whelp art 02, REQ-WB-2). The frame follows distance, not time, so a
// frozen, hasted or slow whelp steps at its own pace. 6 px is 100 ms a frame at the base speed of 60 px/s, the frame time the designer drew the walk with.
export const WALK_FRAME_PX = 6;
