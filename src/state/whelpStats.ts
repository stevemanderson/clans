import { WHELP_START_LEVEL, WHELP_START_MAX_HP, WHELP_START_XP } from "../config/whelp";

// The whelp's stats as game state. No Phaser import: later PRDs (HUD, combat, XP) read and change this.
export interface WhelpStats {
  maxHp: number;
  hp: number;
  level: number;
  xp: number;
}

export function createWhelpStats(): WhelpStats {
  return {
    maxHp: WHELP_START_MAX_HP,
    hp: WHELP_START_MAX_HP,
    level: WHELP_START_LEVEL,
    xp: WHELP_START_XP,
  };
}

// Takes damage off the whelp's HP, never below zero. Defeat is PRD 07.
export function takeDamage(stats: WhelpStats, amount: number): void {
  stats.hp = Math.max(0, stats.hp - amount);
}

// Restores the whelp to full HP, for a respawn (PRD 07).
export function restoreFullHp(stats: WhelpStats): void {
  stats.hp = stats.maxHp;
}
