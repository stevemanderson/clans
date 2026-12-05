// The Bestiary page's layout (Bestiary grid, REQ-BEST-5): a grid of portrait cells and the selected type's stats, side by side when the page
// is wide enough and one above the other when it is not (a phone). Pure functions with no Phaser import, so the arrangements are testable.
// Every length is in units of the page's font size (em), so the page scales with its text.
import type { Point } from "./menu";

export const GRID_COLS = 4; // The grid's columns beside the stats.
export const STACKED_MAX_COLS = 6; // The most columns when the grid has the whole width.
export const CELL_EM = 3.2; // A cell's side.
export const CELL_MIN_PX = 16;
export const CELL_GAP_PX = 4;
export const SECTION_GAP_EM = 1; // Between the grid and the stats.
export const DETAIL_MIN_EM = 22; // The narrowest the stats get beside the grid.
export const COUNT_LINE_EM = 1.4; // The "Seen 3 of 11" line.

export interface BestiaryLayout {
  // The stats sit to the right of the grid (true) or below it (false).
  wide: boolean;
  cols: number;
  rows: number;
  // A cell's side, in pixels.
  cell: number;
  gridWidth: number;
  gridHeight: number;
  // The width the stats rows get.
  detailWidth: number;
  // The space between the grid and the stats, in pixels.
  sectionGap: number;
}

function gridWidthFor(cols: number, cell: number): number {
  return cols * cell + (cols - 1) * CELL_GAP_PX;
}

// The layout for a page `maxWidth` wide at `fontPx` with `count` types.
export function bestiaryLayout(maxWidth: number, fontPx: number, count: number): BestiaryLayout {
  const total = Math.max(1, count);
  const cell = Math.max(CELL_MIN_PX, Math.round(fontPx * CELL_EM));
  const sectionGap = Math.round(fontPx * SECTION_GAP_EM);
  const besideCols = Math.min(GRID_COLS, total);
  const wide = maxWidth >= gridWidthFor(besideCols, cell) + sectionGap + Math.round(fontPx * DETAIL_MIN_EM);
  const cols = wide ? besideCols : Math.max(1, Math.min(STACKED_MAX_COLS, total, Math.floor((maxWidth + CELL_GAP_PX) / (cell + CELL_GAP_PX))));
  const rows = Math.ceil(total / cols);
  const gridWidth = gridWidthFor(cols, cell);
  return {
    wide,
    cols,
    rows,
    cell,
    gridWidth,
    gridHeight: rows * cell + (rows - 1) * CELL_GAP_PX,
    detailWidth: wide ? maxWidth - gridWidth - sectionGap : maxWidth,
    sectionGap,
  };
}

// Where the cursor can stop: one point per type, in grid order, for `nearestInDirection`.
export function bestiaryGridPoints(count: number, cols: number): Point[] {
  return Array.from({ length: count }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }));
}

// The line above the grid (REQ-BEST-7).
export function seenText(seen: number, total: number): string {
  return `Seen ${seen} of ${total}`;
}

// The part of a rectangle that is inside the view from `viewTop` for `viewHeight`, or null when none of it is (a scrolled page never draws over the
// tabs or past the panel). Only the vertical edges are cut.
export function clipRectY<T extends { y: number; height: number }>(rect: T, viewTop: number, viewHeight: number): T | null {
  const top = Math.max(rect.y, viewTop);
  const bottom = Math.min(rect.y + rect.height, viewTop + viewHeight);
  return bottom > top ? { ...rect, y: top, height: bottom - top } : null;
}

// The top of grid row `row` below the page's top, in the page's own pixels: the count line and its gap, then the rows. `cursorBand` uses it to
// keep the selected cell in view when the page scrolls.
export function gridRowTop(row: number, cell: number, countHeight: number, countGap: number): number {
  return countHeight + countGap + row * (cell + CELL_GAP_PX);
}
