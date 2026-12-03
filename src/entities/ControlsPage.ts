import Phaser from "phaser";
import { CONTROLS } from "../config/input";
import { KEYBOARD_DEVICE, TOUCH_DEVICE } from "../config/players";
import { layouts } from "../input/layouts";
import {
  KEY_ACTIONS,
  KeyAction,
  PAD_ACTIONS,
  PadAction,
  RESERVED_PAD_TEXT,
  RESERVED_TEXT,
  RawPress,
  assignKey,
  assignPad,
  keysText,
  padText,
} from "../state/layout";
import { stepRow } from "../state/menu";
import type { Band } from "../state/menuPanel";
import { RowList } from "./RowList";
import { MenuContext, MenuPage, MenuSize, PageScroller } from "./MenuPage";
import { RowSpec, selectableOrdinal } from "../state/menuRows";

type Row = { kind: "action"; action: KeyAction | PadAction } | { kind: "reset" } | { kind: "done" };

// The Controls tab (controls-remap REQ-REMAP-1): the opener's own device, each action's binding, a Reset row and a Done row.
// Confirm on an action waits for the next key or button, which becomes its binding. The touch device sees its fixed layout and changes nothing.
export class ControlsPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  // Driven by the device's default navigation as well as its current one, so a bad layout never traps the player (REQ-REMAP-5).
  readonly fixedNavigation = true;
  private readonly list: RowList;
  private readonly context: MenuContext;
  private row = 0;
  private listening = false;
  private message = "";
  private closeAsked = false;
  private lastSpecs: RowSpec[] = [];

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.list = new RowList(scene);
    this.objects = this.list.objects;
  }

  private get touch(): boolean {
    return this.context.controls.device === TOUCH_DEVICE;
  }

  // Nothing to change: the touch device, or a pad that has gone since it opened the menu.
  private get readOnly(): boolean {
    return this.touch || (this.context.controls.device !== KEYBOARD_DEVICE && this.padId === null);
  }

  private get padId(): string | null {
    return this.context.controls.padId;
  }

  private rows(): Row[] {
    if (this.readOnly) {
      return [];
    }
    const actions: readonly (KeyAction | PadAction)[] = this.padId === null ? KEY_ACTIONS : PAD_ACTIONS;
    return [...actions.map((action): Row => ({ kind: "action", action })), { kind: "reset" }, { kind: "done" }];
  }

  private actionLabel(action: string): string {
    return CONTROLS.find((c) => c.id === action)?.label ?? action;
  }

  private bindingText(action: KeyAction | PadAction): string {
    const padId = this.padId;
    if (padId === null) {
      return keysText(layouts.keyboardLayout()[action as KeyAction]);
    }
    return padText(padId, layouts.padLayout(padId)[action as PadAction]);
  }

  // What the page shows, as rows: a title, then each action with its binding (the picked one waits for a key), Reset and Done.
  private specs(): RowSpec[] {
    if (this.readOnly && !this.touch) {
      return [{ kind: "line", text: "Controls: Gamepad (not connected)", tone: "accent" }];
    }
    if (this.touch) {
      return [
        { kind: "line", text: "Controls: Touch (fixed)", tone: "accent" },
        { kind: "gap" },
        ...CONTROLS.filter((c) => c.touch !== null).map((c): RowSpec => ({ kind: "row", label: c.label, value: c.touch ?? "" })),
      ];
    }
    const padId = this.padId;
    const out: RowSpec[] = [{ kind: "line", text: padId === null ? "Controls: Keyboard" : `Controls: Gamepad (${padId.split(" (")[0]})`, tone: "accent" }, { kind: "gap" }];
    this.rows().forEach((row, i) => {
      if (row.kind === "action") {
        const waiting = this.listening && i === this.row;
        out.push({ kind: "row", label: this.actionLabel(row.action), value: waiting ? "press a key or button..." : this.bindingText(row.action), selectable: true, tone: waiting ? "accent" : "text" });
      } else {
        out.push({ kind: "row", label: row.kind === "reset" ? "Reset to defaults" : "Done", value: "", selectable: true });
      }
    });
    if (this.message) {
      out.push({ kind: "gap" }, { kind: "line", text: this.message, tone: "muted" });
    }
    return out;
  }

  open(): void {
    this.row = 0;
    this.listening = false;
    this.message = "";
    this.closeAsked = false;
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    this.lastSpecs = this.specs();
    return this.list.set(this.lastSpecs, this.row, maxWidth, fontPx);
  }

  // The page is rows, which the menu scrolls when they are taller than the panel, keeping the cursor row in view.
  get scroller(): PageScroller {
    return this.list;
  }

  cursorBand(): Band | null {
    // A read-only or touch page has no cursor.
    return this.readOnly || this.touch ? null : this.list.band();
  }

  place(x: number, y: number): void {
    this.list.place(x, y);
  }

  setVisible(visible: boolean): void {
    // Leaving the tab ends any wait for a key, so coming back never finds the page armed.
    if (!visible) {
      this.listening = false;
    }
    this.list.setVisible(visible);
  }

  // Reads this frame's raw presses. While waiting, the first key or button of the opener's own device becomes the binding.
  // A reserved one is ignored with a line of text, and the page keeps waiting (REQ-REMAP-3, REQ-REMAP-6).
  frame(): boolean {
    if (this.readOnly) {
      this.listening = false;
      return false;
    }
    if (!this.listening) {
      return false;
    }
    const press = this.context.controls.raw.find((p) => (this.padId === null ? p.kind === "key" : p.kind === "pad"));
    if (!press) {
      return false;
    }
    this.assign(press);
    return true;
  }

  private assign(press: RawPress): void {
    const row = this.rows()[this.row];
    if (row?.kind !== "action") {
      this.listening = false;
      return;
    }
    const padId = this.padId;
    let refused: string | null;
    if (press.kind === "key" && padId === null) {
      const result = assignKey(layouts.keyboardLayout(), row.action as KeyAction, press.name);
      refused = result.refused;
      if (!refused) {
        layouts.setKeyboard(result.layout);
      }
    } else if (press.kind === "pad" && padId !== null) {
      const result = assignPad(layouts.padLayout(padId), row.action as PadAction, press.index);
      refused = result.refused;
      if (!refused) {
        layouts.setPad(padId, result.layout);
      }
    } else {
      return;
    }
    if (refused === RESERVED_TEXT || refused === RESERVED_PAD_TEXT) {
      this.message = refused;
      return;
    }
    this.listening = false;
    this.message = refused ?? "";
  }

  capturing(): boolean {
    return this.listening;
  }

  wantsClose(): boolean {
    const ask = this.closeAsked;
    this.closeAsked = false;
    return ask;
  }

  up(): void {
    this.row = stepRow(this.row, this.rows().length, -1);
    this.message = "";
  }

  down(): void {
    this.row = stepRow(this.row, this.rows().length, 1);
    this.message = "";
  }

  left(): void {}

  right(): void {}

  confirm(): void {
    const row = this.rows()[this.row];
    if (!row) {
      return;
    }
    this.message = "";
    if (row.kind === "action") {
      this.listening = true;
    } else if (row.kind === "reset") {
      if (this.padId === null) {
        layouts.resetKeyboard();
      } else {
        layouts.resetPad(this.padId);
      }
      this.message = "Defaults restored.";
    } else {
      this.closeAsked = true;
    }
  }

  cancel(): boolean {
    return false;
  }

  // A click on a row selects it, and stops any wait for a key (REQ-REMAP-5).
  click(_x: number, y: number): boolean {
    const index = selectableOrdinal(this.lastSpecs, this.list.rowAt(y));
    if (index < 0) {
      return false;
    }
    this.row = index;
    this.listening = false;
    this.message = "";
    return true;
  }
}
