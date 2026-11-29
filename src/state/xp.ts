// XP and level rules (PRD 08). Pure functions with no Phaser import, so they can be checked without a renderer.
import { LEVEL_XP_THRESHOLDS, WHELP_MAX_LEVEL } from "../config/xp";
import { WhelpStats } from "./whelpStats";

// Checks the threshold table at startup, so a missing or unordered threshold fails at startup and not as a wrong level.
export function validateXpTable(table: Readonly<Record<number, number>> = LEVEL_XP_THRESHOLDS): void {
  let previous = 0;
  for (let level = 2; level <= WHELP_MAX_LEVEL; level++) {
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

// XP the whelp needs to reach its next level, or null at the cap (the HUD shows MAX).
export function xpToNextLevel(level: number): number | null {
  if (level >= WHELP_MAX_LEVEL) {
    return null;
  }
  return LEVEL_XP_THRESHOLDS[level + 1];
}

// Adds a reward to the whelp's XP and levels it up (REQ-23, REQ-24). Returns the levels reached, in order.
// A reward that crosses two thresholds raises the level once for each, so it never skips a level (PRD 08 edge cases).
// Each level reached also grants one stat point (PRD 11, REQ-33), so a double level-up grants two.
// At the cap the reward is discarded (REQ-25): XP does not rise and does not bank for a later level, so nothing is returned.
export function grantXp(stats: WhelpStats, amount: number): number[] {
  const reached: number[] = [];
  if (stats.level >= WHELP_MAX_LEVEL) {
    return reached;
  }
  stats.xp += amount;
  while (stats.level < WHELP_MAX_LEVEL && stats.xp >= LEVEL_XP_THRESHOLDS[stats.level + 1]) {
    stats.level += 1;
    stats.unspentPoints += 1;
    reached.push(stats.level);
  }
  return reached;
}
