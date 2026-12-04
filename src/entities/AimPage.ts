import Phaser from "phaser";
import { TOUCH_DEVICE, KEYBOARD_DEVICE } from "../config/players";
import { aimSettings } from "../input/aimSettings";
import { AimField, AimKind, aimFields, aimKind, aimValueText, stepAimSetting } from "../state/aimSettings";
import { stepRow } from "../state/menu";
import type { Band } from "../state/menuPanel";
import { RowSpec, selectableOrdinal } from "../state/menuRows";
import { RowList } from "./RowList";
import { MenuContext, MenuPage, MenuSize, PageScroller } from "./MenuPage";

type Row = { kind: "setting"; field: AimField } | { kind: "reset" } | { kind: "done" };

const LABELS: Record<AimField, string> = { mode: "Manual aim", autoTurn: "Auto-turn", mouseHoldSec: "Mouse hold" };

// The Aim tab (aim-settings REQ-1): the opener's own device and its settings, a Reset row and a Done row. Confirm or left and right change the
// picked setting, which takes effect on the next frame and is saved at once. Only the opener's presses reach it, so no other whelp changes them.
export class AimPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly list: RowList;
  private readonly context: MenuContext;
  private row = 0;
  private message = "";
  private closeAsked = false;
  private lastSpecs: RowSpec[] = [];

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.list = new RowList(scene);
    this.objects = this.list.objects;
  }

  // The opener's device kind, or null for a pad that has gone since it opened the menu.
  private get kind(): AimKind | null {
    const { device, padId } = this.context.controls;
    return device !== KEYBOARD_DEVICE && device !== TOUCH_DEVICE && padId === null ? null : aimKind(device, padId);
  }

  private rows(): Row[] {
    const kind = this.kind;
    if (!kind) {
      return [];
    }
    return [...aimFields(kind).map((field): Row => ({ kind: "setting", field })), { kind: "reset" }, { kind: "done" }];
  }

  private specs(): RowSpec[] {
    const kind = this.kind;
    if (!kind) {
      return [{ kind: "line", text: "Aim: Gamepad (not connected)", tone: "accent" }];
    }
    const s = aimSettings.get(kind);
    const title = kind === "keyboard" ? "Keyboard" : kind === "touch" ? "Touch" : `Gamepad (${kind.slice(4).split(" (")[0]})`;
    const out: RowSpec[] = [{ kind: "line", text: `Aim: ${title}`, tone: "accent" }, { kind: "gap" }];
    for (const row of this.rows()) {
      if (row.kind === "setting") {
        out.push({ kind: "row", label: LABELS[row.field], value: `< ${aimValueText(s, row.field)} >`, selectable: true });
      } else {
        out.push({ kind: "row", label: row.kind === "reset" ? "Reset to defaults" : "Done", value: "", selectable: true });
      }
    }
    if (s.mode === "stay" && s.autoTurn) {
      out.push({ kind: "gap" }, { kind: "line", text: "With stay, auto-turn works only until you aim by hand.", tone: "muted" });
    }
    if (this.message) {
      out.push({ kind: "gap" }, { kind: "line", text: this.message, tone: "muted" });
    }
    return out;
  }

  open(): void {
    this.row = 0;
    this.message = "";
    this.closeAsked = false;
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    this.lastSpecs = this.specs();
    return this.list.set(this.lastSpecs, this.row, maxWidth, fontPx);
  }

  get scroller(): PageScroller {
    return this.list;
  }

  cursorBand(): Band | null {
    return this.kind ? this.list.band() : null;
  }

  place(x: number, y: number): void {
    this.list.place(x, y);
  }

  setVisible(visible: boolean): void {
    this.list.setVisible(visible);
  }

  up(): void {
    this.row = stepRow(this.row, this.rows().length, -1);
    this.message = "";
  }

  down(): void {
    this.row = stepRow(this.row, this.rows().length, 1);
    this.message = "";
  }

  private change(dir: 1 | -1): void {
    const kind = this.kind;
    const row = this.rows()[this.row];
    if (kind && row?.kind === "setting") {
      aimSettings.set(kind, stepAimSetting(aimSettings.get(kind), row.field, dir));
      this.message = "";
    }
  }

  left(): void {
    this.change(-1);
  }

  right(): void {
    this.change(1);
  }

  confirm(): void {
    const kind = this.kind;
    const row = this.rows()[this.row];
    if (!kind || !row) {
      return;
    }
    if (row.kind === "setting") {
      this.change(1);
    } else if (row.kind === "reset") {
      aimSettings.reset(kind);
      this.message = "Defaults restored.";
    } else {
      this.closeAsked = true;
    }
  }

  wantsClose(): boolean {
    const ask = this.closeAsked;
    this.closeAsked = false;
    return ask;
  }

  cancel(): boolean {
    return false;
  }

  click(_x: number, y: number): boolean {
    const index = selectableOrdinal(this.lastSpecs, this.list.rowAt(y));
    if (index < 0) {
      return false;
    }
    this.row = index;
    this.message = "";
    return true;
  }
}
