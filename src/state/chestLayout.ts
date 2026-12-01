// The chest page's size rules (Academy and Trials 05, REQ-79 edge cases: the page fits a 12 by 12 chest and the
// 6 by 6 bag on a 1280 by 720 window), shared by the shop page (Shop 02). Pure functions with no Phaser import, so the fit is testable.
// Every length is in units of the page's font size (em), so the page scales with its text.

export const CELL_EM = 2.2; // The widest a cell gets.
export const ROW_EM = 2.8; // The height of one row of either grid.
export const PAD_EM = 1.2; // The panel's padding, on each side.
export const DETAIL_GAP_EM = 0.5; // Above the line that describes the cursor.
export const DETAIL_LINE_EM = 1.3; // The height of that line, with room for the text's own padding.
// Minimum gutter, in screen pixels, between the panel and the screen edge (PRD 10's rule, reused here).
export const GUTTER_PX = 16;
// The font the page wants on a roomy screen, as a share of the screen's shorter side, and its floor.
const FONT_SHARE = 0.04;
const MIN_FONT_PX = 12;
// The smallest font the fit may shrink to on a very short screen.
const MIN_FIT_FONT_PX = 8;

// The rows the page lays out: the taller of the two grids, so a chest smaller than the bag still leaves the bag room.
export function chestPageRows(chestRows: number, bagRows: number): number {
  return Math.max(chestRows, bagRows);
}

// The panel's height in em for `rows` grid rows: padding, the grids, and `textLines` lines of text with one gap
// (the chest page's one detail line; the shop page's gold line above the grids and its detail lines below).
export function chestPageHeightEm(rows: number, textLines = 1): number {
  return PAD_EM * 2 + rows * ROW_EM + DETAIL_GAP_EM + textLines * DETAIL_LINE_EM;
}

// The page's font size for a screen: the size the menus use, shrunk when that would make the panel taller than
// the screen less its gutters. Never below MIN_FIT_FONT_PX, so a screen too short for even that overflows.
export function chestPageFontPx(width: number, height: number, rows: number, textLines = 1): number {
  const wanted = Math.max(MIN_FONT_PX, Math.round(Math.min(width, height) * FONT_SHARE));
  const fits = Math.floor((height - GUTTER_PX * 2) / chestPageHeightEm(rows, textLines));
  return Math.max(MIN_FIT_FONT_PX, Math.min(wanted, fits));
}
