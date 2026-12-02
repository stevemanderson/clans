import Phaser from "phaser";
import { WHELP_STAT_LABELS, WHELP_STAT_ORDER, WhelpStatKey } from "../config/stats";
import { stepRow } from "../state/menu";
import { spendPoint } from "../state/whelpStats";
import { effectText } from "../state/effects";
import { resistLine } from "../state/armour";
import { EFFECT_KINDS } from "../config/effects";
import { clanAttributeLines } from "../state/clans";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";

const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";
// Marks the picked row.
const CURSOR_MARK = "> ";
const NO_CURSOR_MARK = "  ";
// Pads each label to the same width, so the values line up in the monospace font.
const LABEL_WIDTH = 9;
// The Range row shows the whelp's Range total. It comes after the spendable stats and takes no points (PRD 17, REQ-66, REQ-70).
const RANGE_LABEL = "Range";
const EFFECT_LABEL = "Effect";
// One row per spendable stat, then the Range row. The Weapon row went to the inventory page (PRD 16, REQ-62).
const SPENDABLE_COUNT = WHELP_STAT_ORDER.length;
const ROW_COUNT = SPENDABLE_COUNT + 1;

// The stats tab (PRD 11, REQ-34, PRD 17). Lists each stat with its value, then the unspent points.
// Attack and Range show their totals, with the gear bonus in brackets (REQ-70), e.g. `Attack 5 (+3)`.
// Up and down pick a row. Confirm on a stat spends one point on it, and does nothing when there are no points or the row is Range.
// Cancel does nothing here, so it closes the menu (PRD 16, REQ-60).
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
    // The weapon's part is the one fixed when the menu opened (REQ-72). The base Attack is live, so a spent point shows at once.
    const gear = this.context.gearAtOpen;
    const valueOf = (key: WhelpStatKey): string => {
      if (key === "attack") {
        return `${stats.attack + gear.attackBonus} (+${gear.attackBonus})`;
      }
      // Defence shows its total with the armour's part in brackets, frozen with the rest of the gear (Status effects 03).
      if (key === "defence") {
        return `${stats.defence + gear.defenceBonus} (+${gear.defenceBonus})`;
      }
      return `${stats[key]}`;
    };
    const statLines = WHELP_STAT_ORDER.map((key, i) => {
      const mark = i === this.row ? CURSOR_MARK : NO_CURSOR_MARK;
      return `${mark}${WHELP_STAT_LABELS[key].padEnd(LABEL_WIDTH)}${valueOf(key)}`;
    });
    const rangeMark = SPENDABLE_COUNT === this.row ? CURSOR_MARK : NO_CURSOR_MARK;
    const rangeLine = `${rangeMark}${RANGE_LABEL.padEnd(LABEL_WIDTH)}${gear.range} (+${gear.rangeBonus})`;
    // The weapon's status effect, if any, under Range and outside the cursor rows (Status effects 01).
    const effectLines = gear.effect ? [`${NO_CURSOR_MARK}${EFFECT_LABEL.padEnd(LABEL_WIDTH)}${effectText(gear.effect)}`] : [];
    // The whelp's resistance to each effect, e.g. "Freeze resist 50%" (Status effects 03, REQ-123). Outside the cursor rows.
    const resistLines = EFFECT_KINDS.map((kind) => `${NO_CURSOR_MARK}${resistLine(kind, gear.resist[kind])}`);
    // The clan heads the page and takes no cursor row (Clans 01, REQ-127), with its attributes listed under it (Clans 02, REQ-128).
    const clanLines = [`Clan: ${this.context.clan.name}`, ...clanAttributeLines(this.context.clan).map((l) => `  ${l}`)];
    // The equipped skill under the clan's attributes, or nothing when the slot is empty (Clan skills 01, REQ-133).
    if (this.context.skill) {
      clanLines.push(`Skill: ${this.context.skill.name}`);
    }
    const lines = [...clanLines, "", ...statLines, rangeLine, ...effectLines, "", ...resistLines, "", `Points to spend: ${stats.unspentPoints}`];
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

  left(): void {}

  right(): void {}

  confirm(): void {
    if (this.row < SPENDABLE_COUNT) {
      spendPoint(this.context.stats, WHELP_STAT_ORDER[this.row]);
    }
  }

  cancel(): boolean {
    return false;
  }
}
