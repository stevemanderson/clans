import Phaser from "phaser";
import { WHELP_STAT_LABELS, WHELP_STAT_ORDER } from "../config/stats";
import { stepRow } from "../state/menu";
import { findWeapon, nextWeaponId } from "../state/weapons";
import { spendPoint } from "../state/whelpStats";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";

const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";
// Marks the picked row, as the inventory page marks its picked row.
const CURSOR_MARK = "> ";
const NO_CURSOR_MARK = "  ";
// Pads each label to the same width, so the values line up in the monospace font.
const LABEL_WIDTH = 9;
const WEAPON_LABEL = "Weapon";
// The Weapon row comes after the stats, so its row number is the count of stats (PRD 14, REQ-47).
const WEAPON_ROW = WHELP_STAT_ORDER.length;
const ROW_COUNT = WEAPON_ROW + 1;

// The stats tab (PRD 11, REQ-34, extended by PRD 14). Lists each stat with its value, then the Weapon row, then the unspent points.
// Up and down pick a row. Confirm on a stat spends one point on it, and does nothing when there are no points.
// Confirm on Weapon cycles to the next weapon (REQ-47). Cancel does nothing here.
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
    const weaponMark = this.row === WEAPON_ROW ? CURSOR_MARK : NO_CURSOR_MARK;
    const weaponLine = `${weaponMark}${WEAPON_LABEL.padEnd(LABEL_WIDTH)}${findWeapon(stats.weapon).name}`;
    const lines = [...statLines, weaponLine, "", `Points to spend: ${stats.unspentPoints}`];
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
    this.row = stepRow(this.row, ROW_COUNT, -1);
  }

  down(): void {
    this.row = stepRow(this.row, ROW_COUNT, 1);
  }

  confirm(): void {
    const stats = this.context.stats;
    if (this.row === WEAPON_ROW) {
      stats.weapon = nextWeaponId(stats.weapon);
      return;
    }
    spendPoint(stats, WHELP_STAT_ORDER[this.row]);
  }

  cancel(): void {}
}
