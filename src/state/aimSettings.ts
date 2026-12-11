// The player's aim settings (aim-settings). Pure: no Phaser and no browser global, so the rules can be checked without either.
// A device keeps its own values, saved in the browser beside its control layout and read back by the same never-throwing helpers.
import { MOUSE_AIM_HOLD_SEC } from "../config/input";
import { KEYBOARD_DEVICE, TOUCH_DEVICE } from "../config/players";
import { AimRule, DEFAULT_AIM_RULE, ManualAimMode } from "./aim";
import { isRemoteDevice } from "./players";
import { LayoutStore, storeRead, storeRemove, storeWrite } from "./layout";

export interface AimSettings extends AimRule {
  // Seconds the mouse stays a manual aim, on the keyboard device only.
  mouseHoldSec: number;
}

export const DEFAULT_AIM_SETTINGS: AimSettings = { ...DEFAULT_AIM_RULE, mouseHoldSec: MOUSE_AIM_HOLD_SEC };
export const MANUAL_MODES: readonly ManualAimMode[] = ["while used", "stay"];
export const MOUSE_HOLD_CHOICES: readonly number[] = [0.5, 1, 1.5, 2, 3];

export type AimField = "mode" | "autoTurn" | "mouseHoldSec";

// A device kind: the keyboard, a pad by its model (not its slot, as remapping does), or touch.
export type AimKind = "keyboard" | "touch" | `pad.${string}`;

export function aimKind(device: string, padId: string | null): AimKind {
  // A seat on another screen has no pad of its own on this one, so it takes the defaults of a pad (Network play 03).
  if (isRemoteDevice(device)) {
    return "pad.remote";
  }
  if (device === KEYBOARD_DEVICE) {
    return "keyboard";
  }
  return device === TOUCH_DEVICE ? "touch" : `pad.${padId ?? ""}`;
}

// The settings a kind shows: the mouse hold is the keyboard's alone, and touch has no mouse (REQ-4).
export function aimFields(kind: AimKind): readonly AimField[] {
  return kind === "keyboard" ? ["mode", "autoTurn", "mouseHoldSec"] : ["mode", "autoTurn"];
}

export function aimStoreKey(kind: AimKind): string {
  return `clans.aim.${kind}`;
}

// Each setting that is missing or not one we offer falls back to its own default.
export function sanitizeAimSettings(raw: unknown): AimSettings {
  const o = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    mode: MANUAL_MODES.find((m) => m === o.mode) ?? DEFAULT_AIM_SETTINGS.mode,
    autoTurn: typeof o.autoTurn === "boolean" ? o.autoTurn : DEFAULT_AIM_SETTINGS.autoTurn,
    mouseHoldSec: MOUSE_HOLD_CHOICES.find((h) => h === o.mouseHoldSec) ?? DEFAULT_AIM_SETTINGS.mouseHoldSec,
  };
}

// Moves one setting to the next (+1) or previous (-1) choice, wrapping at the ends. Returns a new object.
export function stepAimSetting(s: AimSettings, field: AimField, dir: 1 | -1): AimSettings {
  if (field === "autoTurn") {
    return { ...s, autoTurn: !s.autoTurn };
  }
  const choices: readonly (string | number)[] = field === "mode" ? MANUAL_MODES : MOUSE_HOLD_CHOICES;
  const at = Math.max(0, choices.indexOf(s[field]));
  const next = choices[(at + dir + choices.length) % choices.length];
  return { ...s, [field]: next };
}

export function loadAimSettings(store: LayoutStore | null, kind: AimKind): AimSettings {
  return sanitizeAimSettings(storeRead(store, aimStoreKey(kind)));
}

export function saveAimSettings(store: LayoutStore | null, kind: AimKind, s: AimSettings): boolean {
  return storeWrite(store, aimStoreKey(kind), s);
}

export function clearAimSettings(store: LayoutStore | null, kind: AimKind): void {
  storeRemove(store, aimStoreKey(kind));
}

// What the page calls each value.
export function aimValueText(s: AimSettings, field: AimField): string {
  if (field === "autoTurn") {
    return s.autoTurn ? "on" : "off";
  }
  return field === "mode" ? s.mode : `${s.mouseHoldSec} s`;
}
