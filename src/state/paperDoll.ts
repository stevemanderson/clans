// The inventory page's layout (Inventory preview, REQ-PREVIEW-6): the bag on the left, and the equipment slots arranged around the whelp's preview
// like a paper doll on the right. Pure, so a test can fit it at any screen size. No Phaser import.
import { DOLL_COLS, EquipmentSlotDef, PREVIEW_PLACE } from "../config/equipment";
import { CHAR_WIDTH_EM } from "../config/theme";
import type { Rect } from "./menu";

// Sizes in units of the menu's font size, so the page scales with the text (PRD 10, text size).
const CHAR_EM = CHAR_WIDTH_EM + 0.02;
const CELL_EM = 2.2; // The widest a bag cell gets.
const ROW_EM = 2.8; // The height of one row of the bag, and of the slot boxes.
const COLUMN_GAP_EM = 0.8; // Between the bag and the slots.
export const HAND_PAD_PX = 8;
export const CELL_GAP_PX = 2;
const MIN_CELL_PX = 16;

export interface DollLayout {
  cell: number;
  rowH: number;
  // The gap between the bag and the slots.
  gap: number;
  bagWidth: number;
  // The slots' boxes and the preview's box, in the page's own pixels from its top-left corner.
  slots: Rect[];
  preview: Rect;
  width: number;
  // The height of the bag and the slots, before the detail lines.
  height: number;
}

export function dollLayout(maxWidth: number, fontPx: number, bagCols: number, bagRows: number, slots: readonly EquipmentSlotDef[]): DollLayout {
  const rowH = Math.round(fontPx * ROW_EM);
  const gap = Math.round(fontPx * COLUMN_GAP_EM);
  // A column is as wide as the longest slot name, so the names fit at the menu's text size.
  const longest = Math.max(1, ...slots.map((slot) => slot.name.length));
  let unit = Math.ceil(longest * fontPx * CHAR_EM) + HAND_PAD_PX;
  const room = maxWidth - DOLL_COLS * unit - gap - (bagCols - 1) * CELL_GAP_PX;
  const cell = Math.max(MIN_CELL_PX, Math.min(Math.round(fontPx * CELL_EM), Math.floor(room / bagCols)));
  const bagWidth = bagCols * cell + (bagCols - 1) * CELL_GAP_PX;
  // The columns take all the width the bag leaves, so they fill the right side of the page.
  unit = Math.max(unit, Math.floor((maxWidth - bagWidth - gap) / DOLL_COLS));
  const x0 = bagWidth + gap;
  const box = (col: number, span: number, row: number, rows: number): Rect => ({
    x: x0 + col * unit,
    y: row * rowH,
    width: span * unit - CELL_GAP_PX,
    height: rows * rowH - CELL_GAP_PX,
  });
  const p = PREVIEW_PLACE;
  const rows = Math.max(p.row + p.rows, ...slots.map((s) => s.row + 1));
  return {
    cell,
    rowH,
    gap,
    bagWidth,
    slots: slots.map((s) => box(s.col, s.span, s.row, 1)),
    preview: box(p.col, p.span, p.row, p.rows),
    width: x0 + DOLL_COLS * unit - CELL_GAP_PX,
    height: Math.max(rows, bagRows) * rowH,
  };
}
