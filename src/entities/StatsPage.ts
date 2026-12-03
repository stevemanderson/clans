import Phaser from "phaser";
import { WHELP_STAT_LABELS, WHELP_STAT_ORDER, WhelpStatKey } from "../config/stats";
import { stepRow } from "../state/menu";
import { spendPoint } from "../state/whelpStats";
import { levelStageText, statValueText } from "../state/stage";
import { effectText, hasteText } from "../state/effects";
import { resistLine } from "../state/armour";
import { RESIST_KINDS } from "../config/effects";
import { clanAttributeLines } from "../state/clans";
import { cycleSkill, skillRowText } from "../state/skill";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";
import type { Band } from "../state/menuPanel";
import { lineBand } from "./textBand";
import { CSS, FONT_FAMILY } from "../config/theme";

const TEXT_COLOR = CSS.text;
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
// The Skill row (Raise Dead 02, REQ-171) follows Range, and exists only when the clan has more than one skill to choose from.
const SKILL_ROW = ROW_COUNT;
const SKILL_LABEL = "Skill";

// The stats tab (PRD 11, REQ-34, PRD 17). Lists each stat with its value, then the unspent points.
// Attack and Range show their totals, with the gear bonus in brackets (REQ-70), e.g. `Attack 5 (+3)`.
// Up and down pick a row. Confirm on a stat spends one point on it, and does nothing when there are no points or the row is Range.
// Cancel does nothing here, so it closes the menu (PRD 16, REQ-60).
export class StatsPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly text: Phaser.GameObjects.Text;
  private readonly context: MenuContext;
  private row = 0;
  private lastLines: string[] = [];
  private cursorLine = 0;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.text = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.objects = [this.text];
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    const stats = this.context.stats;
    // The page is shared by every opener, so a cursor left on the Skill row by a clan with a choice is pulled back for one without.
    this.row = Math.min(this.row, this.rowCount() - 1);
    // The weapon's part is the one fixed when the menu opened (REQ-72). The base Attack is live, so a spent point shows at once.
    const gear = this.context.gearAtOpen;
    // Attack and Defence show their total with the gear's part and the growth stage's bonus in brackets (Status effects 03; Growth stages, REQ-5).
    const valueOf = (key: WhelpStatKey): string =>
      statValueText(key, stats[key], key === "attack" ? gear.attackBonus : key === "defence" ? gear.defenceBonus : 0, stats.level);
    const statLines = WHELP_STAT_ORDER.map((key, i) => {
      const mark = i === this.row ? CURSOR_MARK : NO_CURSOR_MARK;
      return `${mark}${WHELP_STAT_LABELS[key].padEnd(LABEL_WIDTH)}${valueOf(key)}`;
    });
    const rangeMark = SPENDABLE_COUNT === this.row ? CURSOR_MARK : NO_CURSOR_MARK;
    const rangeLine = `${rangeMark}${RANGE_LABEL.padEnd(LABEL_WIDTH)}${gear.range} (+${gear.rangeBonus})`;
    // The weapon's status effect, if any, under Range and outside the cursor rows (Status effects 01).
    // The Skill row, when there is a choice (REQ-171), right after Range and in the cursor's reach.
    const skillRow = this.hasSkillRow()
      ? [`${this.row === SKILL_ROW ? CURSOR_MARK : NO_CURSOR_MARK}${SKILL_LABEL.padEnd(LABEL_WIDTH)}${skillRowText(this.context.skill?.name ?? "None")}`]
      : [];
    const hasted = hasteText(this.context.effects);
    const hasteLines = hasted ? [`${NO_CURSOR_MARK}${hasted}`] : [];
    const effectLines = gear.effect ? [`${NO_CURSOR_MARK}${EFFECT_LABEL.padEnd(LABEL_WIDTH)}${effectText(gear.effect)}`] : [];
    // The whelp's resistance to each effect, e.g. "Freeze resist 50%" (Status effects 03, REQ-123). Outside the cursor rows.
    const resistLines = RESIST_KINDS.map((kind) => `${NO_CURSOR_MARK}${resistLine(kind, gear.resist[kind])}`);
    // The clan heads the page and takes no cursor row (Clans 01, REQ-127), with its attributes listed under it (Clans 02, REQ-128).
    const clanLines = [`Clan: ${this.context.clan.name}`, ...clanAttributeLines(this.context.clan).map((l) => `  ${l}`)];
    // The equipped skill under the clan's attributes, or nothing when the slot is empty (Clan skills 01, REQ-133). A clan with a choice
    // shows it on the Skill row below instead (Raise Dead 02, REQ-171).
    if (this.context.skill && !this.hasSkillRow()) {
      clanLines.push(`Skill: ${this.context.skill.name}`);
    }
    const lines = [...clanLines, levelStageText(stats.level), "", ...statLines, rangeLine, ...skillRow, ...effectLines, ...hasteLines, "", ...resistLines, "", `Points to spend: ${stats.unspentPoints}`];
    this.lastLines = lines;
    // The cursor rows follow the clan lines, the level line and the blank line.
    this.cursorLine = clanLines.length + 2 + this.row;
    this.text.setFontSize(fontPx).setWordWrapWidth(maxWidth).setText(lines.join("\n"));
    return { width: this.text.width, height: this.text.height };
  }

  // The page is one block of text, so the menu scrolls it when it is taller than the panel, keeping the cursor row in view.
  get scrollText(): Phaser.GameObjects.Text {
    return this.text;
  }

  cursorBand(): Band {
    return lineBand(this.text, this.lastLines, this.cursorLine);
  }

  place(x: number, y: number): void {
    this.text.setPosition(x, y);
  }

  setVisible(visible: boolean): void {
    this.text.setVisible(visible);
  }

  // True when the opener's clan has a choice of skills, so the Skill row is there.
  private hasSkillRow(): boolean {
    return this.context.skills.length > 1;
  }

  private rowCount(): number {
    return this.hasSkillRow() ? ROW_COUNT + 1 : ROW_COUNT;
  }

  up(): void {
    this.row = stepRow(Math.min(this.row, this.rowCount() - 1), this.rowCount(), -1);
  }

  down(): void {
    this.row = stepRow(Math.min(this.row, this.rowCount() - 1), this.rowCount(), 1);
  }

  // Left and right change the equipped skill on the Skill row, and do nothing on the others (REQ-171). The scene applies the choice
  // when the menu closes (REQ-172), so nothing about the whelp changes while the menu is open.
  left(): void {
    this.changeSkill(-1);
  }

  right(): void {
    this.changeSkill(1);
  }

  private changeSkill(step: 1 | -1): void {
    if (!this.hasSkillRow() || this.row !== SKILL_ROW) {
      return;
    }
    const next = cycleSkill(
      this.context.skills.map((s) => s.id),
      this.context.skill?.id ?? null,
      step,
    );
    this.context.skill = this.context.skills.find((s) => s.id === next) ?? this.context.skill;
  }

  confirm(): void {
    if (this.row < SPENDABLE_COUNT) {
      spendPoint(this.context.stats, WHELP_STAT_ORDER[this.row]);
    }
  }

  cancel(): boolean {
    return false;
  }
}
