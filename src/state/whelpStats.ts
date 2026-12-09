import { WHELP_PX_PER_SPEED_POINT, WHELP_START_LEVEL, WHELP_START_XP } from "../config/whelp";
import { stageBonus } from "./stage";
import { WHELP_START_STATS, WHELP_STAT_LABELS, WHELP_STAT_ORDER, WHELP_STAT_PER_POINT, WhelpStatKey } from "../config/stats";

// The whelp's stats as game state. No Phaser import: later PRDs (HUD, combat, XP) read and change this.
export interface WhelpStats {
  maxHp: number;
  hp: number;
  // Damage per attack (PRD 11, REQ-35).
  attack: number;
  // Reduces the contact damage the whelp takes (PRD 11, REQ-35).
  defence: number;
  // Sets how fast the whelp moves, in pixels per second per point (PRD 15, REQ-50). Read by moveSpeedPx.
  speed: number;
  level: number;
  xp: number;
  // Stat points earned by reaching levels and not yet spent (PRD 11, REQ-33). Kept until spent.
  unspentPoints: number;
  // Flat bonuses from the whelp's unlocked passives (Skill tree 04, REQ-TREE-6). Worked out from the tree and never saved: the scene
  // and the Skills tab set it by refreshPassives(). The totals below and in totals.ts add it in.
  bonus?: Partial<Record<WhelpStatKey, number>>;
}

export function createWhelpStats(): WhelpStats {
  return {
    maxHp: WHELP_START_STATS.maxHp,
    hp: WHELP_START_STATS.maxHp,
    attack: WHELP_START_STATS.attack,
    defence: WHELP_START_STATS.defence,
    speed: WHELP_START_STATS.speed,
    level: WHELP_START_LEVEL,
    xp: WHELP_START_XP,
    unspentPoints: 0,
  };
}

// Checks the stat tables at startup, so a missing or negative value fails at startup and not as a wrong number in play (PRD 11).
export function validateStatTable(
  start: Readonly<Partial<Record<WhelpStatKey, number>>> = WHELP_START_STATS,
  perPoint: Readonly<Partial<Record<WhelpStatKey, number>>> = WHELP_STAT_PER_POINT,
): void {
  const tables: ReadonlyArray<[string, Readonly<Partial<Record<WhelpStatKey, number>>>]> = [
    ["starting value", start],
    ["per-point increase", perPoint],
  ];
  for (const key of WHELP_STAT_ORDER) {
    for (const [name, table] of tables) {
      const value = table[key];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`The ${name} for ${WHELP_STAT_LABELS[key]} is missing. Set it in config/stats.ts.`);
      }
      if (value < 0) {
        throw new Error(`The ${name} for ${WHELP_STAT_LABELS[key]} is negative (${value}). Fix it in config/stats.ts.`);
      }
      if (key === "maxHp" && name === "starting value" && value === 0) {
        throw new Error("The starting value for Max HP is zero. A whelp that starts with no HP respawns every frame. Set it in config/stats.ts.");
      }
      if (key === "speed" && name === "starting value" && value === 0) {
        throw new Error("The starting value for Speed is zero. A whelp that cannot move cannot be played. Set it in config/stats.ts.");
      }
    }
  }
}

// Checks the Speed conversion at startup: a missing, zero or negative pixels-per-point value fails at startup (PRD 15, REQ-50).
export function validateMoveSpeed(pxPerPoint: number = WHELP_PX_PER_SPEED_POINT): void {
  if (typeof pxPerPoint !== "number" || !Number.isFinite(pxPerPoint)) {
    throw new Error("The movement speed per Speed point is missing. Set WHELP_PX_PER_SPEED_POINT in config/whelp.ts.");
  }
  if (pxPerPoint <= 0) {
    throw new Error(`The movement speed per Speed point is not above zero (${pxPerPoint}). Fix WHELP_PX_PER_SPEED_POINT in config/whelp.ts.`);
  }
}

// The Max HP total: the points' Max HP plus the stage's bonus (Growth stages, REQ-4) and the passives'. Current HP is kept at or below it.
export function maxHpTotal(stats: WhelpStats): number {
  return stats.maxHp + stageBonus(stats.level).maxHp + (stats.bonus?.maxHp ?? 0);
}

// The Speed total: the points' Speed plus the stage's bonus (Growth stages, REQ-4).
export function speedTotal(stats: WhelpStats): number {
  return stats.speed + stageBonus(stats.level).speed + (stats.bonus?.speed ?? 0);
}

// The whelp's movement in pixels per second, from its Speed total (PRD 15, REQ-50).
export function moveSpeedPx(stats: WhelpStats): number {
  return speedTotal(stats) * WHELP_PX_PER_SPEED_POINT;
}

// Spends one unspent point on a stat (PRD 11, REQ-34). Returns false and changes nothing when the whelp has no points.
// Max HP rises by its increase, and current HP rises by the same amount, so the spend does not heal the whelp to full.
export function spendPoint(stats: WhelpStats, key: WhelpStatKey): boolean {
  if (stats.unspentPoints <= 0) {
    return false;
  }
  const increase = WHELP_STAT_PER_POINT[key];
  stats[key] += increase;
  if (key === "maxHp") {
    stats.hp += increase;
  }
  stats.unspentPoints -= 1;
  return true;
}

// Contact damage left after the whelp's Defence (PRD 11, REQ-35). Defence is a plain reduction and never takes it below zero.
export function contactDamageTaken(rawDamage: number, defence: number): number {
  return Math.max(0, rawDamage - defence);
}

// Takes damage off the whelp's HP, never below zero. Defeat is PRD 07.
export function takeDamage(stats: WhelpStats, amount: number): void {
  stats.hp = Math.max(0, stats.hp - amount);
}

// Restores `fraction` of the whelp's maximum HP, rounded up and never above the maximum (Support magic 01, REQ-SUP-3). Returns the HP
// gained, so a whelp already at full HP gains none.
export function heal(stats: WhelpStats, fraction: number): number {
  const before = stats.hp;
  const max = maxHpTotal(stats);
  stats.hp = Math.min(max, stats.hp + Math.ceil(max * fraction));
  return stats.hp - before;
}

// Restores the whelp to full HP, for a respawn (PRD 07).
export function restoreFullHp(stats: WhelpStats): void {
  stats.hp = maxHpTotal(stats);
}
