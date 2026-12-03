// XP and level rules (PRD 08). Pure functions with no Phaser import, so they can be checked without a renderer.
import { LEVEL_XP_THRESHOLDS, XP_PER_LEVEL_BEYOND_TABLE } from "../config/xp";
import { stageMaxHpGain } from "./stage";
import { maxHpTotal, WhelpStats } from "./whelpStats";

// Checks the threshold table at startup, so a missing or unordered threshold fails at startup and not as a wrong level.
export function validateXpTable(table: Readonly<Record<number, number>> = LEVEL_XP_THRESHOLDS): void {
  // The table lists levels 2 up to its highest key, with none missing; levels beyond it follow xpForLevel().
  const top = Math.max(1, ...Object.keys(table).map(Number));
  let previous = 0;
  for (let level = 2; level <= top; level++) {
    const threshold = table[level];
    if (threshold === undefined) {
      throw new Error(`No XP threshold for level ${level}. Add it to LEVEL_XP_THRESHOLDS in config/xp.ts.`);
    }
    if (threshold <= previous) {
      throw new Error(`XP threshold for level ${level} (${threshold}) must be more than the one before (${previous}). Fix config/xp.ts.`);
    }
    previous = threshold;
  }
}

// Total XP needed to reach a level: the table's value, or for a level past the table, the last listed one plus
// XP_PER_LEVEL_BEYOND_TABLE for each level further. Level 1 needs none.
export function xpForLevel(level: number, table: Readonly<Record<number, number>> = LEVEL_XP_THRESHOLDS): number {
  if (level <= 1) {
    return 0;
  }
  const listed = table[level];
  if (listed !== undefined) {
    return listed;
  }
  const top = Math.max(1, ...Object.keys(table).map(Number));
  return (top > 1 ? table[top] : 0) + (level - top) * XP_PER_LEVEL_BEYOND_TABLE;
}

// XP the whelp needs to reach its next level. There is no cap, so there is always a next level.
export function xpToNextLevel(level: number): number {
  return xpForLevel(level + 1);
}

// Adds a reward to the whelp's XP and levels it up (REQ-23, REQ-24). Returns the levels reached, in order.
// A reward that crosses two thresholds raises the level once for each, so it never skips a level (PRD 08 edge cases).
// Each level reached also grants one stat point (PRD 11, REQ-33), so a double level-up grants two.
// There is no level cap, so a reward is never discarded.
export function grantXp(stats: WhelpStats, amount: number): number[] {
  const reached: number[] = [];
  const levelBefore = stats.level;
  stats.xp += amount;
  while (stats.xp >= xpForLevel(stats.level + 1)) {
    stats.level += 1;
    stats.unspentPoints += 1;
    reached.push(stats.level);
  }
  // A level that crosses a stage level raises current HP by the Max HP the stage added, so the change is never a loss (Growth stages, REQ-5).
  // A downed whelp (0 HP, waiting to respawn) stays down.
  if (stats.hp > 0) {
    stats.hp = Math.min(maxHpTotal(stats), stats.hp + stageMaxHpGain(levelBefore, stats.level));
  }
  return reached;
}
