// Pause menu rules (PRD 09, PRD 10). Pure functions with no Phaser import.
import { ActionName } from "../config/input";

// The keys the menu acts on this frame. Each is true only on the frame it was pressed. click is a mouse click's
// screen point, or null: it reaches the menu only from the keyboard device's frame (controls-standard REQ-7).
export interface MenuPresses {
  tabPrev: boolean;
  tabNext: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  cancel: boolean;
  click: Point | null;
}

// The menu's presses for one device's frame. A null frame (a device that has gone) presses nothing.
export function menuPresses(frame: { pressed: ReadonlySet<ActionName>; pointerPressed: Point | null } | null): MenuPresses {
  const has = (action: ActionName): boolean => frame?.pressed.has(action) ?? false;
  return {
    tabPrev: has("tabPrev"),
    tabNext: has("tabNext"),
    up: has("up"),
    down: has("down"),
    left: has("left"),
    right: has("right"),
    confirm: has("confirm"),
    cancel: has("cancel"),
    click: frame?.pointerPressed ?? null,
  };
}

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

// A point on a page's layout, in the page's own units (PRD 16, the bag grid and the equipment slots).
export interface Point {
  x: number;
  y: number;
}

// The index of the point the cursor moves to from points[from] in direction `dir` (a unit step on one axis, such as {x: 1, y: 0}).
// Only points ahead of the cursor count. The nearest one along the direction wins, and a point off that line costs twice its
// sideways distance, so the cursor lands on the item that lines up best. Returns `from` when no point lies that way (PRD 16, REQ-60).
export function nearestInDirection(from: number, points: readonly Point[], dir: Point): number {
  const origin = points[from];
  let best = from;
  let bestCost = Infinity;
  points.forEach((p, i) => {
    if (i === from) {
      return;
    }
    const dx = p.x - origin.x;
    const dy = p.y - origin.y;
    const along = dx * dir.x + dy * dir.y;
    if (along <= 0) {
      return;
    }
    const across = Math.abs(dx * dir.y - dy * dir.x);
    const cost = along + 2 * across;
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  });
  return best;
}

// The actions that went down this frame: held now, and not held last frame. On the first frame after a scene starts
// there is no last frame, so a button still held from the screen before (a confirm that dismissed the results screen)
// is not a new press: it counts only once it is let go and pressed again. Otherwise a whelp starting beside its own
// chest would open it.
export function newPresses<T>(down: ReadonlySet<T>, last: ReadonlySet<T>, firstFrame: boolean): Set<T> {
  return firstFrame ? new Set<T>() : new Set([...down].filter((name) => !last.has(name)));
}
