// Map props (Map props, REQ-PROP-1): drawings larger than a tile that block only some of the tiles they cover. No Phaser import.

export interface PropDef {
  id: string;
  // The drawing's size in pixels, drawn as it is and never scaled.
  width: number;
  height: number;
  // The tiles it blocks, as a rectangle in tiles, and where that rectangle's top left corner is in the drawing.
  blocks: { cols: number; rows: number };
  blocksAt: { x: number; y: number };
  // A second image, `<id>-shadow.png`, of the same size, drawn on the ground under everyone.
  shadow: boolean;
}

// The images are `public/art/props/<id>.png`; the sources are `art/props/<id>.aseprite`. Tiled shows them from maps/props.tsx.
export const PROPS: readonly PropDef[] = [
  { id: "dead-tree", width: 96, height: 132, blocks: { cols: 3, rows: 1 }, blocksAt: { x: 23, y: 108 }, shadow: true },
  { id: "stump", width: 64, height: 32, blocks: { cols: 4, rows: 2 }, blocksAt: { x: 0, y: 0 }, shadow: false },
];

export const PROP_ART_DIR = "art/props";

// One prop on a map: its kind and the tile at the top left of the tiles it blocks.
export interface PropPlacement {
  kind: string;
  col: number;
  row: number;
}
