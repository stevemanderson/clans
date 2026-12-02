// Input bindings (PRD 03, controls-standard). No Phaser import, so this file runs under the test setup.
// This file is the only place that names a key or a button index. Game logic reads named actions (see src/input/InputActions.ts).
// references/documents/controls.md is generated from this file by `npm run controls:doc`.

// Button actions. attack (PRD 07) and menu (PRD 09, the pause menu) are both in use. skill (Clan skills 01) charges the equipped skill while held.
// tabPrev and tabNext (PRD 10) switch the pause menu's tabs; they do nothing during play.
export type ButtonAction = "attack" | "skill" | "menu" | "confirm" | "cancel" | "tabPrev" | "tabNext";
export type DirectionAction = "up" | "down" | "left" | "right";
export type ActionName = ButtonAction | DirectionAction;
// Aim is not read by name in game logic: it is the right stick on a pad and the mouse pointer on the keyboard device.
// It has a row in the table so the reference doc shows it.
export type ControlId = ActionName | "aim";

// A control as a player names it. index is the browser's button index, or null for a stick, which has no button.
export interface PadBinding {
  index: number | null;
  name: string;
}

// One row of the table: every device's binding for one action.
export interface ControlRow {
  id: ControlId;
  label: string; // the action's name in the reference doc
  keyboard: readonly string[]; // Phaser key names (see Phaser.Input.Keyboard.KeyCodes). Empty when the keyboard has no key for it.
  mouse: string | null; // what the mouse does for it, or null when it does nothing
  touch: string | null; // the on-screen control or tap that does it (the layout is in ./touch), or null when touch does nothing for it
  pad: PadBinding; // the standard gamepad: the browser's "standard" mapping (Xbox layout; Switch-style pads map the same way)
}

// Key names as a player reads them. Letters and digits are shown as they are.
export const KEY_LABELS: Readonly<Record<string, string>> = {
  UP: "Up arrow",
  DOWN: "Down arrow",
  LEFT: "Left arrow",
  RIGHT: "Right arrow",
  SPACE: "Space",
  ENTER: "Enter",
  ESC: "Esc",
  BACKSPACE: "Backspace",
};

// The control table. Keyboard values keep their current bindings. Indices 12 to 15 are the D-pad.
// The left stick drives movement on any pad. A model whose buttons differ is a row in PAD_PROFILES, not a change here.
export const CONTROLS: readonly ControlRow[] = [
  { id: "up", label: "Move up", keyboard: ["UP", "W"], mouse: null, touch: "Left stick", pad: { index: 12, name: "D-pad up" } },
  { id: "down", label: "Move down", keyboard: ["DOWN", "S"], mouse: null, touch: "Left stick", pad: { index: 13, name: "D-pad down" } },
  { id: "left", label: "Move left", keyboard: ["LEFT", "A"], mouse: null, touch: "Left stick", pad: { index: 14, name: "D-pad left" } },
  { id: "right", label: "Move right", keyboard: ["RIGHT", "D"], mouse: null, touch: "Left stick", pad: { index: 15, name: "D-pad right" } },
  { id: "aim", label: "Aim", keyboard: [], mouse: "Mouse pointer, else automatic", touch: "Automatic; hold ATTACK and drag", pad: { index: null, name: "Right stick, else automatic" } },
  { id: "attack", label: "Attack", keyboard: ["SPACE", "J"], mouse: "Left click", touch: "ATTACK button", pad: { index: 7, name: "RT" } }, // PRD 13: was X, index 2
  { id: "skill", label: "Skill", keyboard: ["K"], mouse: "Right click", touch: "SKILL button", pad: { index: 2, name: "X" } }, // Clan skills 01, REQ-134: hold to charge, release to use
  { id: "menu", label: "Pause menu", keyboard: ["ESC", "I"], mouse: null, touch: "MENU button", pad: { index: 9, name: "Start" } }, // Start / +
  { id: "confirm", label: "Confirm", keyboard: ["ENTER", "E"], mouse: null, touch: "USE button", pad: { index: 0, name: "A" } },
  { id: "cancel", label: "Cancel", keyboard: ["X", "BACKSPACE"], mouse: null, touch: "BACK button", pad: { index: 1, name: "B" } },
  { id: "tabPrev", label: "Previous tab", keyboard: ["Q"], mouse: "Click a tab", touch: "Tap a tab, or the RENAME button on a list", pad: { index: 4, name: "LB" } }, // PRD 10
  { id: "tabNext", label: "Next tab", keyboard: ["R"], mouse: "Click a tab", touch: "Tap a tab, or the DELETE button on a list", pad: { index: 5, name: "RB" } }, // PRD 10
];

// Controller models, matched by a substring of the pad's id. The first match in the table wins.
// A profile lists only the buttons it differs on. Every other control keeps its standard binding from CONTROLS.
// The SN30 Pro in its current mode reports X as index 3 (PRD 07 follow-up), Start as 11 (PRD 09), LB and RB as 6 and 7 (PRD 10),
// and its right trigger as 9, so the attack is the trigger on it (PRD 13). Its X is index 3, so the skill is X there too (Clan skills 01).
export interface PadProfile {
  name: string; // the column heading in the reference doc
  idContains: string;
  buttons: Partial<Record<ControlId, PadBinding>>;
}

export const PAD_PROFILES: readonly PadProfile[] = [
  {
    name: "8BitDo SN30 Pro",
    idContains: "SN30 Pro",
    buttons: {
      attack: { index: 9, name: "RT" },
      skill: { index: 3, name: "X" },
      menu: { index: 11, name: "Start" },
      tabPrev: { index: 6, name: "LB" },
      tabNext: { index: 7, name: "RB" },
    },
  },
];

// Throws when a profile can never match. An empty id matches every pad. A row whose id contains an earlier row's id
// matches only pads that earlier row already takes. The doc generator and the tests both run this.
export function validateProfiles(profiles: readonly PadProfile[]): void {
  profiles.forEach((profile, i) => {
    if (profile.idContains === "") {
      throw new Error(`Pad profile "${profile.name}" has an empty id and would match every pad`);
    }
    const shadow = profiles.slice(0, i).find((earlier) => profile.idContains.includes(earlier.idContains));
    if (shadow) {
      throw new Error(`Pad profile "${profile.name}" can never match: "${shadow.name}" matches first`);
    }
  });
}

const ROWS: ReadonlyMap<ControlId, ControlRow> = new Map(CONTROLS.map((row) => [row.id, row]));

// The binding for one control on the pad with this id: its profile's if a profile matches, else the standard one.
export function resolvePad(profiles: readonly PadProfile[], padId: string, id: ControlId): PadBinding {
  const profile = profiles.find((p) => padId.includes(p.idContains));
  return profile?.buttons[id] ?? ROWS.get(id)!.pad;
}

// A player's own layout (controls-remap). This file holds no storage and no Phaser: the layer that loads and saves layouts
// (src/input/layouts.ts) installs itself here as the source, and the two lookups below read it. With no source, or nothing
// saved, they return the defaults from the table.
export interface LayoutSource {
  // The keys the player has for this action, or null when the keyboard layout is the default.
  keyboard(action: ActionName): readonly string[] | null;
  // The pad's button for this action, `undefined` when the pad has no own layout, or null when the action has no button.
  pad(padId: string, action: ActionName): number | null | undefined;
}

let layoutSource: LayoutSource | null = null;

export function setLayoutSource(source: LayoutSource | null): void {
  layoutSource = source;
}

// Button index for an action on the pad with this id, or null for a stick or an action left without a button. Read once per pad per frame.
export function gamepadButtonIndex(padId: string, action: ActionName): number | null {
  const own = layoutSource?.pad(padId, action);
  return own === undefined ? defaultGamepadButtonIndex(padId, action) : own;
}

// The table's button for this pad model, ignoring the player's layout.
export function defaultGamepadButtonIndex(padId: string, action: ActionName): number | null {
  return resolvePad(PAD_PROFILES, padId, action).index;
}

// Views of the table for the game's per-action lookups. Aim is left out, since game logic has no aim action name.
function byAction<T>(pick: (row: ControlRow) => T): Record<ActionName, T> {
  const out = {} as Record<ActionName, T>;
  for (const row of CONTROLS) {
    if (row.id !== "aim") {
      out[row.id] = pick(row);
    }
  }
  return out;
}

// Keyboard defaults: Phaser key names. Arrow keys and WASD both move. The reference doc shows these.
export const DEFAULT_KEYBOARD_BINDINGS: Readonly<Record<ActionName, readonly string[]>> = byAction((row) => row.keyboard);

// Keyboard: Phaser key names, the player's layout where there is one (controls-remap REQ-REMAP-8). Read once per scene start.
export const KEYBOARD_BINDINGS: Readonly<Record<ActionName, readonly string[]>> = (() => {
  const out = {} as Record<ActionName, readonly string[]>;
  for (const action of Object.keys(DEFAULT_KEYBOARD_BINDINGS) as ActionName[]) {
    Object.defineProperty(out, action, { enumerable: true, get: () => layoutSource?.keyboard(action) ?? DEFAULT_KEYBOARD_BINDINGS[action] });
  }
  return out;
})();

// Standard gamepad button indices, as the table has them. Only the actions with a button have one.
export const GAMEPAD_BUTTONS: Readonly<Record<ActionName, number | null>> = byAction((row) => row.pad.index);

// Stick deflection below this length (0 to 1) counts as zero, so stick drift does not move the whelp.
export const STICK_DEAD_ZONE = 0.2;

// Seconds the mouse stays a manual aim after it last moved over the canvas (shared-one-button-combat REQ-2). Holding the left
// button keeps it manual too. After that the aim goes back to the nearest creature in reach, or the way the whelp moves.
export const MOUSE_AIM_HOLD_SEC = 1;

// Holding a direction in a menu steps once at once, then after MENU_REPEAT_DELAY_SEC again every MENU_REPEAT_INTERVAL_SEC
// until it is let go (menu-hold-to-repeat REQ-1). Placeholders, to be tuned in play.
export const MENU_REPEAT_DELAY_SEC = 0.35;
export const MENU_REPEAT_INTERVAL_SEC = 0.09;
