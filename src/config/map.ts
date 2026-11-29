// Academy map dimensions. One place to change the world size (PRD 01: map size is one constant).
// Doubled for same-screen-multiplayer-02 (was 40 by 30), so the shared camera has room to zoom out. Placeholder size.
export const TILE_SIZE = 16;
export const MAP_COLS = 80;
export const MAP_ROWS = 60;

export const MAP_WIDTH_PX = MAP_COLS * TILE_SIZE;
export const MAP_HEIGHT_PX = MAP_ROWS * TILE_SIZE;

// Thickness of the visible boundary drawn around the map. Movement stops inside it (PRD 03).
export const MAP_BORDER_PX = 2;

// Academy gate: the tile where a defeated whelp respawns (PRD 07). Placeholder. A blocked tile is fine,
// because the respawn takes the nearest free tile (state/combat.ts).
export const ACADEMY_GATE_COL = 20;
export const ACADEMY_GATE_ROW = 26;
