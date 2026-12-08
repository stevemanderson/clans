// The ground tileset (Ground tiles, REQ-GROUND-1): the designer's field tiles, 8 across and 3 down, each one map tile in size. No Phaser import.
// The image is `public/art/ground/field.png`; the source is `art/ground/field.aseprite`. Tiled shows it from maps/field.tsx.
export const GROUND_COLS = 8;
export const GROUND_ROWS = 3;
export const GROUND_TILE_COUNT = GROUND_COLS * GROUND_ROWS;
export const GROUND_IMAGE = "art/ground/field.png";

// A map's ground is one number per map tile, row by row: 0 for none, or a tile of the set counted from 1 along its rows.
export type GroundTiles = readonly number[];
