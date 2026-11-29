import Phaser from "phaser";
import type { Inventory } from "../state/inventory";
import type { WhelpStats } from "../state/whelpStats";

// Above the map and the strip. The menu's panel draws at MENU_DEPTH, and pages draw their text above it.
export const MENU_DEPTH = 100;
export const MENU_TEXT_DEPTH = MENU_DEPTH + 1;

// What the game lends the pause menu's pages. Pages read it. The one change a page makes is the Stats page spending a point (PRD 11).
// The inventory array is the scene's own. `stats` is the stats of the whelp whose device opened the menu (same-screen-multiplayer-01,
// REQ-36), so the scene swaps it when the menu opens.
export interface MenuContext {
  readonly inventory: Inventory;
  stats: WhelpStats;
}

export interface MenuSize {
  width: number;
  height: number;
}

// One page of the pause menu (PRD 10, REQ-30). A page draws its own content and takes the menu's input.
// The menu owns the tab row and the switching, so a page never sees a tab key.
export interface MenuPage {
  // Screen-space objects, so the main camera ignores them (see AcademyScene).
  readonly objects: Phaser.GameObjects.GameObject[];

  // Sets the page's text size and wrap width for this frame, and returns the size its content needs.
  measure(maxWidth: number, fontPx: number): MenuSize;

  // Moves the page's content so its top-left corner is at (x, y). Called after measure.
  place(x: number, y: number): void;

  // Shows or hides the page's objects. Only the current tab is visible.
  setVisible(visible: boolean): void;

  up(): void;
  down(): void;
  confirm(): void;
  cancel(): void;
}
