// Pause menu rules (PRD 09, PRD 10). Pure functions with no Phaser import.

// The menu action toggles the menu on the frame it is pressed, not on every frame it is held (REQ-27).
// `down` is the action this frame; `wasDown` is the action last frame.
export function nextMenuOpen(open: boolean, down: boolean, wasDown: boolean): boolean {
  const pressed = down && !wasDown;
  return pressed ? !open : open;
}

// Moves the tab index by `step` (-1 or +1) and wraps past either end (PRD 10, REQ-29).
export function stepTab(index: number, count: number, step: number): number {
  if (count <= 0) {
    return 0;
  }
  return (((index + step) % count) + count) % count;
}

// Moves the row selection on a page by `step` and stops at either end, so it does not wrap (PRD 10, scope).
export function stepRow(row: number, count: number, step: number): number {
  if (count <= 0) {
    return 0;
  }
  return Math.min(count - 1, Math.max(0, row + step));
}

// A screen-space rectangle, in game pixels.
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Index of the rectangle that holds this point, or -1 when none does. Edges count as inside (PRD 10, REQ-29 click).
export function tabAt(x: number, y: number, rects: readonly Rect[]): number {
  return rects.findIndex(
    (r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height,
  );
}
