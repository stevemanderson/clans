// Academy map dimensions. One place to change the world size (PRD 01: map size is one constant).
// Placeholder size from the PRD: 40 by 30 tiles.
export const TILE_SIZE = 16;
export const MAP_COLS = 40;
export const MAP_ROWS = 30;

export const MAP_WIDTH_PX = MAP_COLS * TILE_SIZE;
export const MAP_HEIGHT_PX = MAP_ROWS * TILE_SIZE;

// Thickness of the visible boundary drawn around the map. Movement stops inside it (PRD 03).
export const MAP_BORDER_PX = 2;
