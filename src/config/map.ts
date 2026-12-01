// Tile size in pixels, shared by every map (Academy and Trials 02). A map's own size, obstacles, start tile,
// respawn tile and creature spawns live in its definition (config/maps.ts, or config/trials.ts for a Trial), not here.
export const TILE_SIZE = 16;

// Thickness of the visible boundary drawn around a map. Movement stops inside it (PRD 03).
export const MAP_BORDER_PX = 2;
