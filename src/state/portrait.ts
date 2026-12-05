// A Bestiary portrait (Bestiary grid, REQ-BEST-2): the picture of one enemy type in a grid cell, as plain rectangles so it is testable and
// needs no Phaser. Until a type has real art this is the placeholder creature sprite (config/creature.ts) enlarged by a whole number to fill
// the cell, so the pixels stay crisp. A type the group has not seen is a dark silhouette of the same shape. `portraitFor` is the one place
// that decides this, so real art replaces it here and nowhere else.
import { CREATURE_BODY_COLOR, CREATURE_EYE_COLOR, CREATURE_OUTLINE_COLOR, CREATURE_SIZE } from "../config/creature";
import type { EnemyType } from "../config/enemy-types";

// The unseen silhouette: darker than the cell, so it reads as a shape with something to find out.
export const SILHOUETTE_COLOR = 0x07080c;
// Pixels left clear on every side of the picture inside its cell.
const CELL_MARGIN_PX = 2;

export interface PortraitRect {
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
}

export interface Portrait {
  // How many screen pixels one sprite pixel is: a whole number, at least 1.
  scale: number;
  // True for a silhouette, which the page marks with a "?".
  unseen: boolean;
  // Rectangles in the cell's own pixels (its top-left is 0, 0), drawn in order.
  rects: PortraitRect[];
}

// The whole-number enlargement that fits the cell, never below 1 (a cell too small for the sprite draws it at 1 and the margin gives way).
export function portraitScale(cellWidth: number, cellHeight: number): number {
  return Math.max(1, Math.floor((Math.min(cellWidth, cellHeight) - CELL_MARGIN_PX * 2) / CREATURE_SIZE));
}

export function portraitFor(type: EnemyType, seen: ReadonlySet<string>, cell: { width: number; height: number }): Portrait {
  const scale = portraitScale(cell.width, cell.height);
  const size = CREATURE_SIZE * scale;
  const ox = Math.floor((cell.width - size) / 2);
  const oy = Math.floor((cell.height - size) / 2);
  const rect = (x: number, y: number, w: number, h: number, color: number): PortraitRect => ({
    x: ox + x * scale,
    y: oy + y * scale,
    width: w * scale,
    height: h * scale,
    color,
  });
  if (!seen.has(type.id)) {
    return { scale, unseen: true, rects: [rect(0, 0, CREATURE_SIZE, CREATURE_SIZE, SILHOUETTE_COLOR)] };
  }
  // The same drawing as the creature's texture (entities/Creature.ts): an outline, the body inset by one pixel, and two eyes.
  return {
    scale,
    unseen: false,
    rects: [
      rect(0, 0, CREATURE_SIZE, CREATURE_SIZE, CREATURE_OUTLINE_COLOR),
      rect(1, 1, CREATURE_SIZE - 2, CREATURE_SIZE - 2, type.color ?? CREATURE_BODY_COLOR),
      rect(3, 4, 2, 2, CREATURE_EYE_COLOR),
      rect(7, 4, 2, 2, CREATURE_EYE_COLOR),
    ],
  };
}
