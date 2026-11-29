import Phaser from "phaser";
import { WHELP_STAT_LABELS, WHELP_STAT_ORDER } from "../config/stats";
import { stepRow } from "../state/menu";
import { spendPoint } from "../state/whelpStats";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";

const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";
// Marks the picked stat, as the inventory page marks its picked row.
const CURSOR_MARK = "> ";
const NO_CURSOR_MARK = "  ";
// Pads each label to the same width, so the values line up in the monospace font.
const LABEL_WIDTH = 9;

// The stats tab (PRD 11, REQ-34). Lists each stat with its value, then the unspent points.
// Up and down pick a stat. Confirm spends one point on it, and does nothing when there are no points. Cancel does nothing here.
export class StatsPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly text: Phaser.GameObjects.Text;
  private readonly context: MenuContext;
  private row = 0;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.text = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.objects = [this.text];
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    const stats = this.context.stats;
    const statLines = WHELP_STAT_ORDER.map((key, i) => {
      const mark = i === this.row ? CURSOR_MARK : NO_CURSOR_MARK;
      return `${mark}${WHELP_STAT_LABELS[key].padEnd(LABEL_WIDTH)}${stats[key]}`;
    });
    const lines = [...statLines, "", `Points to spend: ${stats.unspentPoints}`];
    this.text.setFontSize(fontPx).setWordWrapWidth(maxWidth).setText(lines.join("\n"));
    return { width: this.text.width, height: this.text.height };
  }

  place(x: number, y: number): void {
    this.text.setPosition(x, y);
  }

  setVisible(visible: boolean): void {
    this.text.setVisible(visible);
  }

  up(): void {
    this.row = stepRow(this.row, WHELP_STAT_ORDER.length, -1);
  }

  down(): void {
    this.row = stepRow(this.row, WHELP_STAT_ORDER.length, 1);
  }

  confirm(): void {
    spendPoint(this.context.stats, WHELP_STAT_ORDER[this.row]);
  }

  cancel(): void {}
}
