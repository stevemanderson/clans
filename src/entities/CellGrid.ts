import Phaser from "phaser";
import { BagStack, itemTypeOf } from "../state/inventory";
import { Rect } from "../state/menu";
import { PALETTE } from "../config/theme";

// A bag cell grid's look, shared by the inventory page's bag and the chest page's two grids (PRD 16, PRD: Academy
// and Trials 05, REQ-79), so the two pages draw the same way.
export const CELL_COLOR = PALETTE.backdrop;
export const FILLED_COLOR = 0x1d2540;
export const EDGE_COLOR = PALETTE.edge;
// The cursor and the submenu's edge, the same blue as the pause menu's tab mark.
export const CURSOR_COLOR = PALETTE.accent;
export const CURSOR_PX = 2;

// The rectangles of a `count`-cell grid, `cols` wide, with its top-left cell at (x, y). Row order, left to right.
export function cellGridRects(x: number, y: number, cols: number, count: number, cellPx: number, rowPx: number, gapPx: number): Rect[] {
  const step = cellPx + gapPx;
  return Array.from({ length: count }, (_, i) => ({
    x: x + (i % cols) * step,
    y: y + Math.floor(i / cols) * rowPx,
    width: cellPx,
    height: rowPx - gapPx,
  }));
}

// Puts each cell's label (top-left) and count (bottom-right) in its rect.
export function positionCellLabels(rects: readonly Rect[], labels: Phaser.GameObjects.Text[], counts: Phaser.GameObjects.Text[]): void {
  rects.forEach((r, i) => {
    labels[i].setPosition(r.x + 2, r.y + 1);
    counts[i].setPosition(r.x + r.width - 1, r.y + r.height - 1);
  });
}

// Fills and outlines each cell by whether it holds a stack, and sets its label (the item's first letter) and
// its count (only for a stackable item).
export function drawCellGrid(
  g: Phaser.GameObjects.Graphics,
  rects: readonly Rect[],
  cells: readonly (BagStack | null)[],
  labels: Phaser.GameObjects.Text[],
  counts: Phaser.GameObjects.Text[],
): void {
  rects.forEach((r, i) => {
    const stack = cells[i];
    g.fillStyle(stack ? FILLED_COLOR : CELL_COLOR, 1).fillRect(r.x, r.y, r.width, r.height);
    g.lineStyle(1, EDGE_COLOR, 1).strokeRect(r.x, r.y, r.width, r.height);
    labels[i].setText(stack ? stack.item.name.charAt(0).toUpperCase() : "");
    const stackable = stack !== null && itemTypeOf(stack.item).stackMax > 1;
    counts[i].setText(stack && stackable ? `x${stack.count}` : "");
  });
}

// The picked option of a submenu (UI theme 02, REQ-1): a filled bar in the accent colour with a marker on its left edge, in place of a `> `
// glyph. `rect` is the option's row inside the submenu's box.
export function drawOptionHighlight(g: Phaser.GameObjects.Graphics, rect: Rect): void {
  g.fillStyle(PALETTE.accent, 0.18).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(PALETTE.accent, 1).fillRect(rect.x, rect.y, 2, rect.height);
}
