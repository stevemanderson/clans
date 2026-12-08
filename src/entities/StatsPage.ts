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
import { MenuContext, MenuPage, MenuSize, PageScroller } from "./MenuPage";
import type { Band } from "../state/menuPanel";
import { RowList } from "./RowList";
import type { RowSpec } from "../state/menuRows";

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
  private readonly rows: RowList;
  private readonly context: MenuContext;
  private row = 0;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.rows = new RowList(scene);
    this.objects = this.rows.objects;
  }

  // The page is rows of label and value, which the menu scrolls when they are taller than the panel, keeping the cursor row in view.
  get scroller(): PageScroller {
    return this.rows;
  }

  cursorBand(): Band | null {
    return this.rows.band();
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    const stats = this.context.stats;
    // The page is shared by every opener, so a cursor left on the Skill row by a clan with a choice is pulled back for one without.
    this.row = Math.min(this.row, this.rowCount() - 1);
    // The weapon's part is the one fixed when the menu opened (REQ-72). The base Attack is live, so a spent point shows at once.
    const gear = this.context.gearAtOpen;
    // Attack and Defence show their total with the gear's part and the growth stage's bonus in brackets (Status effects 03; Growth stages, REQ-5).
    // A total with a bonus is in the good colour, and the bracket says why, so the colour is never the only sign.
    const valueOf = (key: WhelpStatKey): string =>
      statValueText(key, stats[key], key === "attack" ? gear.attackBonus : key === "defence" ? gear.defenceBonus : 0, stats.level);
    const specs: RowSpec[] = [];
    // The clan heads the page and takes no cursor row (Clans 01, REQ-127), with its attributes listed under it (Clans 02, REQ-128).
    specs.push({ kind: "line", text: `Clan: ${this.context.clan.name}` });
    for (const l of clanAttributeLines(this.context.clan)) {
      specs.push({ kind: "line", text: l, tone: "muted" });
    }
    // The equipped skill under the clan's attributes, or nothing when the slot is empty (Clan skills 01, REQ-133). A clan with a choice
    // shows it on the Skill row below instead (Raise Dead 02, REQ-171).
    if (this.context.skill && !this.hasSkillRow()) {
      specs.push({ kind: "line", text: `Skill: ${this.context.skill.name}` });
    }
    specs.push({ kind: "line", text: levelStageText(stats.level), tone: "accent" }, { kind: "gap" });
    for (const key of WHELP_STAT_ORDER) {
      const value = valueOf(key);
      specs.push({ kind: "row", label: WHELP_STAT_LABELS[key], value, selectable: true, tone: value.includes("(+") && !value.includes("(+0)") ? "good" : "text" });
    }
    specs.push({ kind: "row", label: RANGE_LABEL, value: `${gear.range} (+${gear.rangeBonus})`, selectable: true, tone: gear.rangeBonus > 0 ? "good" : "text" });
    // The Skill row, when there is a choice (REQ-171), right after Range and in the cursor's reach.
    if (this.hasSkillRow()) {
      specs.push({ kind: "row", label: SKILL_LABEL, value: skillRowText(this.context.skill?.name ?? "None"), selectable: true });
    }
    // The weapon's status effect, if any, under Range and outside the cursor rows (Status effects 01).
    if (gear.effect) {
      specs.push({ kind: "row", label: EFFECT_LABEL, value: effectText(gear.effect) });
    }
    const hasted = hasteText(this.context.effects);
    if (hasted) {
      specs.push({ kind: "line", text: hasted, tone: "good" });
    }
    // The whelp's resistance to each effect, e.g. "Freeze resist 50%" (Status effects 03, REQ-123). Outside the cursor rows.
    specs.push({ kind: "rule" });
    for (const kind of RESIST_KINDS) {
      specs.push({ kind: "line", text: resistLine(kind, gear.resist[kind]), tone: "muted" });
    }
    specs.push({ kind: "rule" }, { kind: "row", label: "Points to spend", value: `${stats.unspentPoints}`, tone: stats.unspentPoints > 0 ? "accent" : "text" });
    // Earned from Trial goals (Skill tree 01); nothing spends them until the Skills tab.
    specs.push({ kind: "row", label: "Skill points", value: `${this.context.skillPoints}`, tone: this.context.skillPoints > 0 ? "accent" : "text" });
    return this.rows.set(specs, this.row, maxWidth, fontPx);
  }

  place(x: number, y: number): void {
    this.rows.place(x, y);
  }

  setVisible(visible: boolean): void {
    this.rows.setVisible(visible);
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
