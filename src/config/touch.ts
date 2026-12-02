// On-screen touch controls (mobile-touch-controls). No Phaser or DOM import, so this file runs under the test setup.
// This is the only place that says which control sits where. src/input/TouchControls.ts draws it, and no scene names a control.
import { ActionName, CONTROLS, ControlRow } from "./input";

// Which stick a drag drives. The move stick feeds movement and the menu directions. There is no aim stick: the aim follows the
// movement and the nearest creature, or a drag on the button that `aims` (touch-one-button-combat).
export type StickRole = "move";

// Sizes and positions are in vh (1 = one percent of the viewport height), so the layout scales with the screen.
// `edge` is the gap from the left or right edge, and `lift` the gap above the HUD strip.
interface Placement {
  side: "left" | "right";
  edge: number;
  lift: number;
  size: number; // the control's width and height
}

export interface TouchStick extends Placement {
  kind: "stick";
  role: StickRole;
}

export interface TouchButton extends Placement {
  kind: "button";
  action: ActionName;
  text: string; // what the button shows
  // Holding the button and dragging away from where it was touched sets the aim (touch-one-button-combat REQ-4). One button at most.
  aims?: boolean;
  // Hidden until a scene shows it (touch-rename-delete): a button for a list screen, which does nothing in play.
  onDemand?: boolean;
}

export type TouchControl = TouchStick | TouchButton;

// The layout. Thumbs sit low, the middle of the screen stays clear, and the HUD strip is below `lift` 0, so it is never covered.
export const TOUCH_LAYOUT: readonly TouchControl[] = [
  { kind: "stick", role: "move", side: "left", edge: 3, lift: 3, size: 30 },
  { kind: "button", action: "attack", text: "ATTACK", side: "right", edge: 4, lift: 3, size: 28, aims: true },
  // The skill button (Clan skills 01, REQ-135): above ATTACK and much smaller, with no drag to aim, since the move stick steers a charge.
  { kind: "button", action: "skill", text: "SKILL", side: "right", edge: 8, lift: 33, size: 16 },
  { kind: "button", action: "confirm", text: "USE", side: "right", edge: 36, lift: 5, size: 15 },
  { kind: "button", action: "cancel", text: "BACK", side: "right", edge: 36, lift: 22, size: 12 },
  { kind: "button", action: "menu", text: "MENU", side: "left", edge: 3, lift: 36, size: 12 },
  // Rename and delete (touch-rename-delete REQ-TRD-1): the previous-tab and next-tab actions on the lists, shown only there (REQ-TRD-2).
  { kind: "button", action: "tabPrev", text: "RENAME", side: "left", edge: 18, lift: 36, size: 12, onDemand: true },
  { kind: "button", action: "tabNext", text: "DELETE", side: "left", edge: 33, lift: 36, size: 12, onDemand: true },
];

// A stick is at full deflection when dragged this far from its centre, as a share of the stick's size.
export const STICK_RADIUS_RATIO = 0.5;

// True when touch controls should exist: the primary pointer is coarse, or the URL has ?touch=1 (REQ-1).
export function touchEnabled(coarsePrimary: boolean, search: string): boolean {
  return coarsePrimary || new URLSearchParams(search).get("touch") === "1";
}

interface Box {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

// The control's box in vh from the left edge and above the strip, for the overlap check. A width of 100 * (aspect) is not
// known here, so sides are compared on their own edge: two controls on one side must not overlap.
function boxOf(c: Placement): Box {
  return { left: c.edge, right: c.edge + c.size, bottom: c.lift, top: c.lift + c.size };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top;
}

// Throws when the layout can never work: a button for an action the table gives no touch control, an action or stick used
// twice, a missing move stick, more than one button that aims, a size that is not positive, or two controls on one side that overlap.
export function validateTouchLayout(layout: readonly TouchControl[], controls: readonly ControlRow[] = CONTROLS): void {
  const rows = new Map(controls.map((row) => [row.id, row]));
  const actions = new Set<ActionName>();
  const roles = new Set<StickRole>();
  for (const c of layout) {
    if (!(c.size > 0) || c.edge < 0 || c.lift < 0) {
      throw new Error(`Touch control "${c.kind === "stick" ? c.role : c.action}" has a size or position that is not valid`);
    }
    if (c.kind === "button") {
      const row = rows.get(c.action);
      if (!row) {
        throw new Error(`Touch button "${c.text}" names an unknown action "${c.action}"`);
      }
      if (row.touch === null) {
        throw new Error(`Touch button "${c.text}" is for "${c.action}", which has no touch entry in the control table`);
      }
      if (actions.has(c.action)) {
        throw new Error(`Two touch buttons are for "${c.action}"`);
      }
      actions.add(c.action);
    } else {
      if (roles.has(c.role)) {
        throw new Error(`Two touch sticks are the "${c.role}" stick`);
      }
      roles.add(c.role);
    }
  }
  if (!roles.has("move")) {
    throw new Error(`The touch layout has no "move" stick`);
  }
  if (layout.filter((c) => c.kind === "button" && c.aims).length > 1) {
    throw new Error("More than one touch button aims");
  }
  layout.forEach((a, i) => {
    layout.slice(i + 1).forEach((b) => {
      if (a.side === b.side && overlaps(boxOf(a), boxOf(b))) {
        throw new Error(`Two touch controls overlap on the ${a.side}`);
      }
    });
  });
}
