// A player's own control layout (controls-remap). Pure, with no Phaser or browser import: storage is handed in, so it runs under the test setup.
// A keyboard layout maps each remappable action to its keys (Phaser key names, so the physical key). A pad layout maps each to one button index,
// or null for none. Defaults come from the control table in src/config/input.ts, which stays the only place that names a key.
import { ActionName, DEFAULT_KEYBOARD_BINDINGS, KEY_LABELS, PAD_PROFILES, defaultGamepadButtonIndex, resolvePad } from "../config/input";

export type KeyAction = "up" | "down" | "left" | "right" | "attack" | "skill" | "menu" | "confirm" | "cancel" | "tabPrev" | "tabNext";
export type PadAction = "attack" | "skill" | "menu" | "confirm" | "cancel" | "tabPrev" | "tabNext";

// The actions a player can remap, in the order the page lists them (REQ-REMAP-2). Sticks, the D-pad, the mouse and aim are not here.
export const KEY_ACTIONS: readonly KeyAction[] = ["up", "down", "left", "right", "attack", "skill", "menu", "confirm", "cancel", "tabPrev", "tabNext"];
export const PAD_ACTIONS: readonly PadAction[] = ["attack", "skill", "menu", "confirm", "cancel", "tabPrev", "tabNext"];

// These always keep at least one binding, so a player can still open the menu and work a page (REQ-REMAP-4).
export const KEPT_ACTIONS: readonly ActionName[] = ["menu", "confirm", "cancel"];

// The page is driven by the device's default bindings for these as well as its current ones, so a bad layout never traps the player (REQ-REMAP-5).
export const KEY_NAV_ACTIONS: readonly KeyAction[] = ["up", "down", "left", "right", "confirm", "cancel", "tabPrev", "tabNext"];
export const PAD_NAV_ACTIONS: readonly PadAction[] = ["confirm", "cancel", "tabPrev", "tabNext"];

// Never assignable (REQ-REMAP-6): the browser's own keys, and on a pad the D-pad (12 to 15) and Home (16).
export const RESERVED_KEYS: readonly string[] = ["F5", "F11", "F12"];
export const RESERVED_PAD_BUTTONS: readonly number[] = [12, 13, 14, 15, 16];

export const RESERVED_TEXT = "That key is reserved.";
export const RESERVED_PAD_TEXT = "That button is reserved.";

// A key or button that went down, as the Controls page reads it.
export type RawPress = { kind: "key"; name: string } | { kind: "pad"; index: number };

export type KeyLayout = Record<KeyAction, string[]>;
export type PadLayout = Record<PadAction, number | null>;

// What an assign did: the new layout, or the same layout with the line to show when it was refused.
export interface Assigned<T> {
  layout: T;
  refused: string | null;
}

export function isReservedKey(key: string): boolean {
  return RESERVED_KEYS.includes(key);
}

export function isReservedPadButton(index: number): boolean {
  return RESERVED_PAD_BUTTONS.includes(index);
}

export function defaultKeyLayout(): KeyLayout {
  const layout = {} as KeyLayout;
  for (const action of KEY_ACTIONS) {
    layout[action] = [...DEFAULT_KEYBOARD_BINDINGS[action]];
  }
  return layout;
}

// A pad model's defaults: its profile's buttons, else the standard pad's.
export function defaultPadLayout(padId: string): PadLayout {
  const layout = {} as PadLayout;
  for (const action of PAD_ACTIONS) {
    layout[action] = defaultGamepadButtonIndex(padId, action);
  }
  return layout;
}

const KEPT_NAMES: Readonly<Record<string, string>> = { menu: "Pause menu", confirm: "Confirm", cancel: "Cancel" };

function refusedLast(action: string): string {
  return `${KEPT_NAMES[action] ?? action} keeps at least one binding.`;
}

// Gives `action` this one key, replacing every key it had and taking the key from any other action (REQ-REMAP-3).
// Refused, with the layout unchanged, when the key is reserved or the steal would leave menu, confirm or cancel with no key (REQ-REMAP-4).
export function assignKey(layout: KeyLayout, action: KeyAction, key: string): Assigned<KeyLayout> {
  if (isReservedKey(key)) {
    return { layout, refused: RESERVED_TEXT };
  }
  const next = {} as KeyLayout;
  for (const other of KEY_ACTIONS) {
    next[other] = other === action ? [key] : layout[other].filter((k) => k !== key);
    if (other !== action && KEPT_ACTIONS.includes(other) && next[other].length === 0) {
      return { layout, refused: refusedLast(other) };
    }
  }
  return { layout: next, refused: null };
}

// The same for a pad: one button per action. A button another action had is taken from it.
export function assignPad(layout: PadLayout, action: PadAction, button: number): Assigned<PadLayout> {
  if (isReservedPadButton(button) || !Number.isInteger(button) || button < 0) {
    return { layout, refused: RESERVED_PAD_TEXT };
  }
  const next = {} as PadLayout;
  for (const other of PAD_ACTIONS) {
    next[other] = other === action ? button : layout[other] === button ? null : layout[other];
    if (other !== action && KEPT_ACTIONS.includes(other) && next[other] === null) {
      return { layout, refused: refusedLast(other) };
    }
  }
  return { layout: next, refused: null };
}

// True when the layout is exactly the defaults, so there is nothing to save.
export function isDefaultKeyLayout(layout: KeyLayout): boolean {
  return KEY_ACTIONS.every((a) => layout[a].length === DEFAULT_KEYBOARD_BINDINGS[a].length && layout[a].every((k, i) => k === DEFAULT_KEYBOARD_BINDINGS[a][i]));
}

function hasOnlyKeys(value: object, keys: readonly string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((k) => own.includes(k));
}

// A parsed value from storage as a key layout, or null when it cannot be trusted: not an object, an unknown or missing action, an unknown,
// reserved or shared key, or a kept action with no key (REQ-REMAP-7). `isKey` says whether a name is a key the game knows.
export function sanitizeKeyLayout(value: unknown, isKey: (name: string) => boolean): KeyLayout | null {
  if (!value || typeof value !== "object" || Array.isArray(value) || !hasOnlyKeys(value, KEY_ACTIONS)) {
    return null;
  }
  const source = value as Record<string, unknown>;
  const out = {} as KeyLayout;
  const seen = new Set<string>();
  for (const action of KEY_ACTIONS) {
    const keys = source[action];
    if (!Array.isArray(keys) || !keys.every((k) => typeof k === "string" && isKey(k) && !isReservedKey(k) && !seen.has(k))) {
      return null;
    }
    const unique = [...new Set(keys as string[])];
    unique.forEach((k) => seen.add(k));
    out[action] = unique;
  }
  return KEPT_ACTIONS.every((a) => out[a as KeyAction].length > 0) ? out : null;
}

export function sanitizePadLayout(value: unknown): PadLayout | null {
  if (!value || typeof value !== "object" || Array.isArray(value) || !hasOnlyKeys(value, PAD_ACTIONS)) {
    return null;
  }
  const source = value as Record<string, unknown>;
  const out = {} as PadLayout;
  const seen = new Set<number>();
  for (const action of PAD_ACTIONS) {
    const button = source[action];
    if (button === null) {
      out[action] = null;
      continue;
    }
    if (typeof button !== "number" || !Number.isInteger(button) || button < 0 || isReservedPadButton(button) || seen.has(button)) {
      return null;
    }
    seen.add(button);
    out[action] = button;
  }
  return KEPT_ACTIONS.every((a) => out[a as PadAction] !== null) ? out : null;
}

// The part of the Web Storage API a layout needs.
export interface LayoutStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const KEYBOARD_STORE_KEY = "clans.controls.keyboard";

// A pad layout is saved under the pad's browser id, so a model keeps it in any slot (REQ-REMAP-7).
export function padStoreKey(padId: string): string {
  return `clans.controls.pad.${padId}`;
}

export function storeRead(store: LayoutStore | null, key: string): unknown {
  try {
    const raw = store?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function storeWrite(store: LayoutStore | null, key: string, value: unknown): boolean {
  try {
    if (!store) {
      return false;
    }
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function storeRemove(store: LayoutStore | null, key: string): void {
  try {
    store?.removeItem(key);
  } catch {
    // Blocked: the layout was only ever in memory.
  }
}

// The saved layout, or the default when there is none, it cannot be read, or it is not one we wrote (REQ-REMAP-7). Never throws.
export function loadKeyLayout(store: LayoutStore | null, isKey: (name: string) => boolean): KeyLayout {
  return sanitizeKeyLayout(storeRead(store, KEYBOARD_STORE_KEY), isKey) ?? defaultKeyLayout();
}

export function loadPadLayout(store: LayoutStore | null, padId: string): PadLayout {
  return sanitizePadLayout(storeRead(store, padStoreKey(padId))) ?? defaultPadLayout(padId);
}

// Saves the layout. Returns false when it could not be kept (no store, or a blocked or full one); the game goes on either way.
export function saveKeyLayout(store: LayoutStore | null, layout: KeyLayout): boolean {
  return storeWrite(store, KEYBOARD_STORE_KEY, layout);
}

export function savePadLayout(store: LayoutStore | null, padId: string, layout: PadLayout): boolean {
  return storeWrite(store, padStoreKey(padId), layout);
}

// Reset removes the saved layout (REQ-REMAP-10).
export function clearKeyLayout(store: LayoutStore | null): void {
  storeRemove(store, KEYBOARD_STORE_KEY);
}

export function clearPadLayout(store: LayoutStore | null, padId: string): void {
  storeRemove(store, padStoreKey(padId));
}

// --- Names a player reads (REQ-REMAP-9) ---

export const NONE_TEXT = "none";

export function keyLabel(key: string): string {
  return KEY_LABELS[key] ?? key;
}

// The keys of one action as a player reads them: "Space or J", or "none".
export function keysText(keys: readonly string[]): string {
  return keys.length === 0 ? NONE_TEXT : keys.map(keyLabel).join(" or ");
}

const STANDARD_PAD_NAMES: Readonly<Record<number, string>> = { 0: "A", 1: "B", 2: "X", 3: "Y", 4: "LB", 5: "RB", 6: "LT", 7: "RT", 8: "Back", 9: "Start", 10: "L3", 11: "R3" };

// A pad button's name on this model: the name its own profile gives it, else the standard pad's name if no profile matches, else "Button N".
export function padButtonName(padId: string, index: number): string {
  const actions: ActionName[] = [...KEY_ACTIONS, ...PAD_ACTIONS];
  for (const action of actions) {
    const binding = resolvePad(PAD_PROFILES, padId, action);
    if (binding.index === index) {
      return binding.name;
    }
  }
  const modelled = PAD_PROFILES.some((p) => padId.includes(p.idContains));
  return (!modelled && STANDARD_PAD_NAMES[index]) || `Button ${index}`;
}

export function padText(padId: string, index: number | null): string {
  return index === null ? NONE_TEXT : padButtonName(padId, index);
}

// --- Prompt lines that name a key or button (REQ-REMAP-9). Each takes the text of the layout it addresses. ---

export function joinPrompt(touch: boolean, padConfirm: string, keyConfirm: string): string {
  return touch ? `Join: USE, ${padConfirm} on a joystick, or ${keyConfirm}` : `Join: ${padConfirm} on a joystick, or ${keyConfirm} on the keyboard`;
}

export function startPrompt(padMenu: string, keyMenu: string): string {
  return `Start: any joined device presses ${padMenu} (${keyMenu})`;
}
