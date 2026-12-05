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
  // Where the mouse is, on a frame it moved (keyboard device only), else null. A page may put its cursor there, never act on it.
  hover: Point | null;
}

// The menu's presses for one device's frame. A null frame (a device that has gone) presses nothing.
export function menuPresses(frame: { pressed: ReadonlySet<ActionName>; pointerPressed: Point | null; pointerHover?: Point | null } | null): MenuPresses {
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
    hover: frame?.pointerHover ?? null,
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

// A held direction's repeat clock for one frame (menu-hold-to-repeat REQ-1, REQ-2, REQ-7). `heldSec` is how long it has been held
// before this frame, or null when it was not held; `down` is whether it is held now. Returns the clock for next frame (null once
// let go) and whether the direction steps again this frame. The press itself is not counted here (newPresses finds it): the first
// repeat is when the hold passes `delaySec`, then one every `intervalSec`. A frame longer than the interval gives one step, so the
// cursor never jumps.
export function stepRepeat(
  heldSec: number | null,
  down: boolean,
  dtSec: number,
  delaySec: number,
  intervalSec: number,
): { heldSec: number | null; step: boolean } {
  if (!down) {
    return { heldSec: null, step: false };
  }
  if (heldSec === null) {
    return { heldSec: 0, step: false };
  }
  const now = heldSec + dtSec;
  if (now < delaySec) {
    return { heldSec: now, step: false };
  }
  const interval = Math.max(intervalSec, 0.001); // an interval of 0 or less would divide by zero
  const index = (t: number): number => (t < delaySec ? -1 : Math.floor((t - delaySec) / interval));
  return { heldSec: now, step: index(now) > index(heldSec) };
}

// The repeat clocks of every held direction, one per key (a device and a direction, say "pad:0:up"), so two devices or two
// directions never share a clock (menu-hold-to-repeat REQ-3). A clock starts only on a real press made while a menu is up, so a
// direction held from before the menu opened, or from before the scene started, never repeats until it is let go and pressed again.
export class RepeatClocks {
  private readonly held = new Map<string, number>();

  // One frame for one key. `down` is whether it is held, `active` whether a menu is up, and `newPress` whether it went down this
  // frame. Returns true when the key steps again this frame. The press itself is not a repeat.
  step(key: string, down: boolean, active: boolean, newPress: boolean, dtSec: number, delaySec: number, intervalSec: number): boolean {
    if (!down || !active) {
      this.held.delete(key);
      return false;
    }
    if (newPress) {
      this.held.set(key, 0);
      return false;
    }
    const before = this.held.get(key);
    if (before === undefined) {
      return false; // held since before the menu was up: waits for a new press
    }
    const next = stepRepeat(before, true, dtSec, delaySec, intervalSec);
    this.held.set(key, next.heldSec ?? 0);
    return next.step;
  }

  // Forgets every key that starts with `prefix`, such as a device that has gone.
  forget(prefix: string): void {
    for (const key of [...this.held.keys()]) {
      if (key.startsWith(prefix)) {
        this.held.delete(key);
      }
    }
  }
}

// The actions that went down this frame: held now, and not held last frame. On the first frame after a scene starts
// there is no last frame, so a button still held from the screen before (a confirm that dismissed the results screen)
// is not a new press: it counts only once it is let go and pressed again. Otherwise a whelp starting beside its own
// chest would open it.
export function newPresses<T>(down: ReadonlySet<T>, last: ReadonlySet<T>, firstFrame: boolean): Set<T> {
  return firstFrame ? new Set<T>() : new Set([...down].filter((name) => !last.has(name)));
}
