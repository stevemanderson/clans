// Growth stage rules (Growth stages PRD). Pure functions with no Phaser import. The stage is never stored: it is a function of the level
// (REQ-3), so it cannot disagree with it.
import { StageBonus, StageDef, STAGES } from "../config/stages";
import { WHELP_STAT_LABELS, WHELP_STAT_ORDER, WhelpStatKey } from "../config/stats";

// Checks the stage table at startup, as validateXpTable does for the XP table (REQ-2): it must start with a stage at level 1, have rising
// start levels, and give every stage a name and a bonus for every stat.
export function validateStageTable(table: readonly StageDef[] = STAGES): void {
  if (table.length === 0) {
    throw new Error("There are no growth stages. Add them to STAGES in config/stages.ts.");
  }
  if (table[0].startLevel !== 1) {
    throw new Error(`The first growth stage must begin at level 1, not ${table[0].startLevel}. Fix config/stages.ts.`);
  }
  let previous = 0;
  for (const stage of table) {
    if (!stage.name) {
      throw new Error(`Growth stage "${stage.id}" has no name. Fix config/stages.ts.`);
    }
    if (!Number.isInteger(stage.startLevel) || stage.startLevel <= previous) {
      throw new Error(`Growth stage ${stage.name} begins at level ${stage.startLevel}, which must be a whole number above the one before (${previous}). Fix config/stages.ts.`);
    }
    previous = stage.startLevel;
    for (const key of WHELP_STAT_ORDER) {
      const value = stage.bonus[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        throw new Error(`Growth stage ${stage.name} has no valid ${WHELP_STAT_LABELS[key]} bonus (${value}). Fix config/stages.ts.`);
      }
    }
  }
}

// The stage a level is in (REQ-3): the last one that has begun. A very high level stays in the last stage.
export function stageForLevel(level: number, table: readonly StageDef[] = STAGES): StageDef {
  let found = table[0];
  for (const stage of table) {
    if (level >= stage.startLevel) {
      found = stage;
    }
  }
  return found;
}

// The bonus a level's stage adds to each stat (REQ-4, REQ-5).
export function stageBonus(level: number, table: readonly StageDef[] = STAGES): StageBonus {
  return stageForLevel(level, table).bonus;
}

// The stage a level change newly reaches, or null when it stays in the stage it was in (REQ-6). A jump over several stages gives the last.
export function stageReached(fromLevel: number, toLevel: number, table: readonly StageDef[] = STAGES): StageDef | null {
  const after = stageForLevel(toLevel, table);
  return after === stageForLevel(fromLevel, table) ? null : after;
}

// The notice a level change shows on the strip, or null when there is none (REQ-6).
export function stageNotice(fromLevel: number, toLevel: number, table: readonly StageDef[] = STAGES): string | null {
  const stage = stageReached(fromLevel, toLevel, table);
  return stage ? `Now a ${stage.name}!` : null;
}

// The Max HP the stage adds when the level goes from one to another, never negative. A rise in level raises current HP by this (REQ-5).
export function stageMaxHpGain(fromLevel: number, toLevel: number, table: readonly StageDef[] = STAGES): number {
  return Math.max(0, stageBonus(toLevel, table).maxHp - stageBonus(fromLevel, table).maxHp);
}

// The level with its stage, e.g. "Lv 10 Fledgling", for the strip and the Stats tab (REQ-7).
export function levelStageText(level: number, compact = false, table: readonly StageDef[] = STAGES): string {
  const name = stageForLevel(level, table).name;
  return compact ? `Lv${level} ${name}` : `Lv ${level} ${name}`;
}

// A stat's value on the Stats tab: its total with the part that is not points in brackets, e.g. `Attack 5 (+3)`. `gear` is the equipment's part.
// Max HP and Speed have no gear, so they show a bracket only when the stage adds to them.
export function statValueText(key: WhelpStatKey, base: number, gear: number, level: number, table: readonly StageDef[] = STAGES): string {
  const extra = gear + stageBonus(level, table)[key];
  const showBracket = key === "attack" || key === "defence" || extra > 0;
  return showBracket ? `${base + extra} (+${extra})` : `${base}`;
}
