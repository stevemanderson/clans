// The player's control layouts, kept for the session and saved in the browser (controls-remap REQ-REMAP-7, REQ-REMAP-8).
// The rules are pure (src/state/layout.ts). This is the one place that touches the browser's storage and Phaser's key names,
// and it installs itself as the layout source that src/config/input.ts reads, so no scene or entity changes to use a layout.
import Phaser from "phaser";
import { ActionName, LayoutSource, setLayoutSource } from "../config/input";
import {
  KeyAction,
  KeyLayout,
  LayoutStore,
  PAD_ACTIONS,
  PadAction,
  PadLayout,
  clearKeyLayout,
  clearPadLayout,
  keysText,
  padText,
  defaultKeyLayout,
  defaultPadLayout,
  loadKeyLayout,
  loadPadLayout,
  saveKeyLayout,
  savePadLayout,
} from "../state/layout";

// The device's store, or null where reading it throws (a blocked store): layouts then last for the session only.
export function browserStore(): LayoutStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isPhaserKey(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(Phaser.Input.Keyboard.KeyCodes, name);
}

export class Layouts implements LayoutSource {
  private keys: KeyLayout | null = null;
  private readonly pads = new Map<string, PadLayout>();
  // Counts every change to the keyboard layout, so the input layer rebinds its keys when it moves.
  keyboardVersion = 0;

  constructor(private readonly store: () => LayoutStore | null = browserStore) {}

  keyboardLayout(): KeyLayout {
    this.keys ??= loadKeyLayout(this.store(), isPhaserKey);
    return this.keys;
  }

  padLayout(padId: string): PadLayout {
    let layout = this.pads.get(padId);
    if (!layout) {
      layout = loadPadLayout(this.store(), padId);
      this.pads.set(padId, layout);
    }
    return layout;
  }

  keyboard(action: ActionName): readonly string[] | null {
    return this.keyboardLayout()[action as KeyAction] ?? null;
  }

  pad(padId: string, action: ActionName): number | null | undefined {
    return PAD_ACTIONS.includes(action as PadAction) ? this.padLayout(padId)[action as PadAction] : undefined;
  }

  // An action's keyboard binding as a prompt reads it: "Enter or E", or "none".
  keyboardPrompt(action: KeyAction): string {
    return keysText(this.keyboardLayout()[action]);
  }

  // An action's pad button as a prompt reads it. The prompt addresses every pad that is connected, so it names each model's own button
  // once ("A", or "A or B" for two models); with no pad connected, it names the standard pad's (controls-remap REQ-REMAP-9).
  padPrompt(padIds: readonly string[], action: PadAction): string {
    if (padIds.length === 0) {
      return padText("", defaultPadLayout("")[action]);
    }
    return [...new Set(padIds.map((id) => padText(id, this.padLayout(id)[action])))].join(" or ");
  }

  // Every change saves at once (REQ-REMAP-7). A store that is blocked still leaves the layout in memory.
  setKeyboard(layout: KeyLayout): void {
    this.keys = layout;
    this.keyboardVersion++;
    saveKeyLayout(this.store(), layout);
  }

  setPad(padId: string, layout: PadLayout): void {
    this.pads.set(padId, layout);
    savePadLayout(this.store(), padId, layout);
  }

  // Reset: the defaults come back and the saved layout is removed (REQ-REMAP-10).
  resetKeyboard(): void {
    this.keys = defaultKeyLayout();
    this.keyboardVersion++;
    clearKeyLayout(this.store());
  }

  resetPad(padId: string): void {
    this.pads.set(padId, defaultPadLayout(padId));
    clearPadLayout(this.store(), padId);
  }
}

export const layouts = new Layouts();
setLayoutSource(layouts);
