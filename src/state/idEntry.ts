// The join screen's ID entry (Network play 02a, REQ-JOIN-6, 7). Pure: no Phaser import. The ID is typed, pasted, or chosen on a grid of the
// relay's 31 characters, so a keyboard, a pad and the touch overlay all work. Below the grid are the seat count, Join and Back.
import { JOIN_SEATS_MAX, JOIN_SEATS_MIN } from "../config/net";
import { SESSION_ID_ALPHABET, SESSION_ID_LENGTH } from "../relay/core";

export const ID_GRID_COLUMNS = 8;
// The grid's cells: the alphabet, then a delete cell. 31 characters and one delete fill four rows of eight.
export const DELETE_CELL = "<";
export const ID_CELLS: readonly string[] = [...SESSION_ID_ALPHABET, DELETE_CELL];
export const ID_GRID_ROWS = Math.ceil(ID_CELLS.length / ID_GRID_COLUMNS);
// The rows below the grid.
export const SEATS_ROW = ID_GRID_ROWS;
export const JOIN_ROW = ID_GRID_ROWS + 1;
export const BACK_ROW = ID_GRID_ROWS + 2;
const ROWS = ID_GRID_ROWS + 3;

export interface IdEntry {
  id: string;
  row: number;
  col: number;
  seats: number;
}

export type IdAction = "join" | "back" | null;

export const NEW_ID_ENTRY: IdEntry = { id: "", row: 0, col: 0, seats: JOIN_SEATS_MIN };

export interface Presses {
  has(action: string): boolean;
}

// What is typed or pasted, cleaned the same way: upper-cased, anything outside the relay's alphabet dropped (REQ-JOIN-6).
export function cleanId(text: string): string {
  return [...text.toUpperCase()].filter((c) => SESSION_ID_ALPHABET.includes(c)).join("");
}

// Typed or pasted text added to the ID, cut to its length.
export function typeText(entry: IdEntry, text: string): IdEntry {
  return { ...entry, id: (entry.id + cleanId(text)).slice(0, SESSION_ID_LENGTH) };
}

export function backspace(entry: IdEntry): IdEntry {
  return { ...entry, id: entry.id.slice(0, -1) };
}

export function idComplete(entry: IdEntry): boolean {
  return entry.id.length === SESSION_ID_LENGTH;
}

// The cells of one grid row (the last row may be short).
export function rowCells(row: number): readonly string[] {
  return ID_CELLS.slice(row * ID_GRID_COLUMNS, (row + 1) * ID_GRID_COLUMNS);
}

function columnsIn(row: number): number {
  return row < ID_GRID_ROWS ? rowCells(row).length : 1;
}

// One frame. Up and down move between the rows, left and right along a grid row or change the seat count, and confirm takes the cell: a
// character is added, the delete cell removes one, Join joins once the ID is full, Back goes back. Cancel removes a character, or goes back
// when there is none.
export function stepIdEntry(entry: IdEntry, pressed: Presses): { entry: IdEntry; action: IdAction } {
  const dy = (pressed.has("down") ? 1 : 0) - (pressed.has("up") ? 1 : 0);
  const dx = (pressed.has("right") ? 1 : 0) - (pressed.has("left") ? 1 : 0);
  let next = entry;
  if (dy !== 0) {
    const row = (entry.row + dy + ROWS) % ROWS;
    next = { ...next, row, col: Math.min(entry.col, columnsIn(row) - 1) };
  }
  if (dx !== 0) {
    if (next.row === SEATS_ROW) {
      next = { ...next, seats: Math.max(JOIN_SEATS_MIN, Math.min(JOIN_SEATS_MAX, next.seats + dx)) };
    } else if (next.row < ID_GRID_ROWS) {
      const n = columnsIn(next.row);
      next = { ...next, col: (next.col + dx + n) % n };
    }
  }
  if (pressed.has("confirm")) {
    if (next.row < ID_GRID_ROWS) {
      const cell = rowCells(next.row)[next.col];
      return { entry: cell === DELETE_CELL ? backspace(next) : typeText(next, cell), action: null };
    }
    if (next.row === JOIN_ROW && idComplete(next)) {
      return { entry: next, action: "join" };
    }
    if (next.row === BACK_ROW) {
      return { entry: next, action: "back" };
    }
    return { entry: next, action: null };
  }
  if (pressed.has("cancel")) {
    return next.id === "" ? { entry: next, action: "back" } : { entry: backspace(next), action: null };
  }
  return { entry: next, action: null };
}

// The grid as lines of text, the cell under the cursor in brackets so the cursor does not rely on colour.
export function gridLines(entry: IdEntry): string[] {
  const lines: string[] = [];
  for (let r = 0; r < ID_GRID_ROWS; r++) {
    lines.push(rowCells(r).map((c, i) => (entry.row === r && entry.col === i ? `[${c}]` : ` ${c} `)).join(""));
  }
  return lines;
}

// The ID typed so far, with a dot for each character still to come.
export function idText(entry: IdEntry): string {
  return (entry.id + ".".repeat(SESSION_ID_LENGTH - entry.id.length)).split("").join(" ");
}
