import Phaser from "phaser";
import type { Sex } from "../config/sex";
import type { Clan } from "../config/clans";
import type { SkillDef } from "../config/skills";
import type { Inventory } from "../state/inventory";
import type { ActiveEffects } from "../state/effects";
import type { DeviceId } from "../state/players";
import type { RawPress } from "../state/layout";
import type { WhelpTotals } from "../state/totals";
import type { WhelpStats } from "../state/whelpStats";
import type { Band } from "../state/menuPanel";

// Above the map and the strip. The menu's panel draws at MENU_DEPTH, and pages draw their text above it.
export const MENU_DEPTH = 100;
export const MENU_TEXT_DEPTH = MENU_DEPTH + 1;

// What the game lends the pause menu's pages. Pages read it. The one change a page makes is the Stats page spending a point (PRD 11).
// `stats` and `inventory` belong to the whelp whose device opened the menu (same-screen-multiplayer-01, REQ-36; -03, REQ-32),
// so the scene swaps both when the menu opens.
export interface MenuContext {
  inventory: Inventory;
  stats: WhelpStats;
  // The whelp's weapon totals when the menu opened. The Stats tab shows these, so a weapon equipped while the menu is open
  // does not show until it closes (PRD 17, REQ-72).
  gearAtOpen: WhelpTotals;
  // The enemy types the group has defeated, by type id (PRD 12b, REQ-99). Shared by every player, so it is the
  // same whoever opened the menu. The Bestiary reads it and never changes it.
  seen: ReadonlySet<string>;
  // The opener's clan (Clans 01, REQ-127). The Stats tab shows its name and attributes (Clans 02, REQ-128).
  clan: Clan;
  // The opener's equipped skill, or null when its slot is empty (Clan skills 01, REQ-133). The Stats tab shows its name.
  skill: SkillDef | null;
  // Every skill the opener's clan has, in order (Raise Dead 02, REQ-171). With more than one, the Stats tab's Skill row changes `skill` among them,
  // and the scene reads it back when the menu closes.
  skills: readonly SkillDef[];
  // The opener's sex and join colour, which the Inventory tab's whelp preview is drawn with (Inventory preview, REQ-PREVIEW-1).
  sex: Sex;
  outline: number;
  // The opener's gold (Shop 01, REQ-103). The Inventory tab shows it.
  gold: number;
  // The effects on the opener's whelp when the menu opened (Support magic 02, REQ-SUP-10). The Stats tab lists haste while it lasts.
  effects: ActiveEffects;
  // The opener's skill points (Skill tree 01). The Stats tab shows them.
  skillPoints: number;
  // The opener's device, for the Controls tab (controls-remap REQ-REMAP-1).
  controls: ControlsContext;
}

// What the Controls tab needs about the device that opened the menu (controls-remap). The scene fills it when the menu opens and every frame after.
export interface ControlsContext {
  device: DeviceId;
  // The opener's pad id (its model, as the browser names it), or null when the opener is not a pad.
  padId: string | null;
  // The keys or buttons that went down this frame on the opener's device, first presses only.
  raw: readonly RawPress[];
}

export interface PageScroller {
  lineHeight(): number;
  // Cuts the page's objects to the view from `viewTop` for `viewHeight`, or shows them whole when `scrolling` is false.
  clip(viewTop: number, viewHeight: number, scrolling: boolean): void;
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

  // A page that is one block of text can be scrolled: the menu keeps the text size, shows the part that fits the panel, clips the rest and
  // scrolls it (UI theme 01, REQ-8). A page without this is scaled down to fit instead.
  readonly scrollText?: Phaser.GameObjects.Text;

  // The same for a page made of several objects (a RowList): the menu asks it to cut them to the view, and for the height of a line.
  readonly scroller?: PageScroller;

  // The cursor row's top and height in the scrolled text's own pixels, so scrolling keeps it in view. A scrollable page without one
  // has no cursor, and up and down scroll it.
  cursorBand?(): Band | null;

  up(): void;
  down(): void;
  left(): void;
  right(): void;
  confirm(): void;

  // Cancel (PRD 16, REQ-60). Returns true when the page used it, for example to close a submenu. Returns false when the page
  // did not, and the pause menu then closes.
  cancel(): boolean;

  // A mouse click at a screen point, inside the page. Returns true when the page used the click, so the menu redraws (PRD 16).
  // Pages without clickable parts leave it out.
  click?(x: number, y: number): boolean;

  // The mouse moving over a screen point, inside the page, on a frame it moved (MenuPresses.hover). Returns true when the page changed, so the menu
  // redraws. A page puts its cursor there and never acts on it (Bestiary grid, REQ-BEST-3). Pages without a pointer cursor leave it out.
  hover?(x: number, y: number): boolean;

  // --- Optional, for the Controls tab (controls-remap) ---

  // True when the page is driven by the device's default confirm, cancel, direction and tab bindings as well as its current ones (REQ-REMAP-5).
  readonly fixedNavigation?: boolean;

  // Called when the menu opens, so a page can start from its first row.
  open?(): void;

  // Called every frame the page is current, before its inputs. Returns true when the page changed and the menu should redraw.
  frame?(): boolean;

  // True while the page waits for the next key or button. The menu then gives the page nothing else, so the press that assigns never also navigates.
  capturing?(): boolean;

  // True once, when the page asks the menu to close (the Done row).
  wantsClose?(): boolean;
}
