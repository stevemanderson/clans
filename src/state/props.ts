// Prop rules (Map props): the tiles a prop blocks and where its drawing goes. Pure functions with no Phaser import.
import { TILE_SIZE } from "../config/map";
import { PropDef, PropPlacement, PROPS } from "../config/props";
import type { ObstaclePlacement } from "../config/training-ground";

// Anything that blocks a tile: an obstacle, or one tile of a prop.
export interface Solid {
  kind: string;
  col: number;
  row: number;
}

export function propDef(kind: string): PropDef {
  const def = PROPS.find((p) => p.id === kind);
  if (!def) {
    throw new Error(`Unknown prop "${kind}". Use one of: ${PROPS.map((p) => p.id).join(", ")}.`);
  }
  return def;
}

// The tiles one prop blocks.
export function propTiles(prop: PropPlacement): Solid[] {
  const { cols, rows } = propDef(prop.kind).blocks;
  const tiles: Solid[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tiles.push({ kind: prop.kind, col: prop.col + c, row: prop.row + r });
    }
  }
  return tiles;
}

// Every blocked tile of a map: its obstacles and its props' tiles. The movement rules and the map checks read this (REQ-PROP-2).
export function mapSolids(map: { obstacles: readonly ObstaclePlacement[]; props?: readonly PropPlacement[] }): Solid[] {
  return [...map.obstacles, ...(map.props ?? []).flatMap(propTiles)];
}

// Where a placed prop's drawing goes: its top left corner, and the ground line it is sorted by (the bottom of its blocked tiles), in world pixels.
export function propPosition(prop: PropPlacement): { x: number; y: number; baseY: number } {
  const def = propDef(prop.kind);
  return {
    x: prop.col * TILE_SIZE - def.blocksAt.x,
    y: prop.row * TILE_SIZE - def.blocksAt.y,
    baseY: (prop.row + def.blocks.rows) * TILE_SIZE,
  };
}
