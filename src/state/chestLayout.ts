// The chest and shop pages' size rules (Academy and Trials 05, REQ-79 edge cases: the page fits a 12 by 12 chest and the
// 6 by 6 bag on a 1280 by 720 window). The shop page (Shop 02) uses `chestPageRows`, `chestPageHeightEm` and `chestPageFontPx`; the chest page uses
// `chestPageInnerEm` and `chestPageFitFontPx`, below (Chest detail panel). Pure functions with no Phaser import, so the fit is testable.
// Every length is in units of the page's font size (em), so the page scales with its text.

export const CELL_EM = 2.2; // The widest a cell gets.
export const ROW_EM = 2.8; // The height of one row of either grid.
export const PAD_EM = 1.2; // The panel's padding, on each side.
export const DETAIL_GAP_EM = 0.5; // Above the line that describes the cursor (the shop page's detail lines, and the chest page's detail block).
export const DETAIL_LINE_EM = 1.3; // The height of one detail line, with room for the text's own padding.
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
// (the shop page's gold line above the grids and its detail lines below).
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

// The chest page's detail block (Chest detail panel, REQ-CHEST-7): this many lines, under the bag grid, so the layout does not jump as
// the cursor moves. A name, then the item's stats wrapped to up to three lines.
export const CHEST_DETAIL_LINES = 4;

// The chest page's inner height in em: the taller of the chest grid and the bag grid with its detail block under it. With the default
// 12 by 12 chest and 6 by 6 bag the block fits in the space under the bag, so the page is as tall as the chest grid.
export function chestPageInnerEm(chestRows: number, bagRows: number): number {
  return Math.max(chestRows * ROW_EM, bagRows * ROW_EM + DETAIL_GAP_EM + CHEST_DETAIL_LINES * DETAIL_LINE_EM);
}

// The chest page's font size for a screen: the size the menus use, shrunk until the panel fits the screen's height less its gutters.
export function chestPageFitFontPx(width: number, height: number, chestRows: number, bagRows: number): number {
  const wanted = Math.max(MIN_FONT_PX, Math.round(Math.min(width, height) * FONT_SHARE));
  const fits = Math.floor((height - GUTTER_PX * 2) / (PAD_EM * 2 + chestPageInnerEm(chestRows, bagRows)));
  return Math.max(MIN_FIT_FONT_PX, Math.min(wanted, fits));
}
