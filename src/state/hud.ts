import { HUD_MAX_STRIP_PX, HUD_MIN_STRIP_PX, HUD_STRIP_RATIO } from "../config/hud";
import { xpToNextLevel } from "./xp";
import { WhelpStats } from "./whelpStats";

// Pure HUD rules (PRD 04). No Phaser import, so the values can be checked without a renderer.

// Height of the bottom status strip, in screen pixels, for a viewport of this height.
export function stripHeight(viewportHeight: number): number {
  const scaled = Math.round(viewportHeight * HUD_STRIP_RATIO);
  return Math.min(HUD_MAX_STRIP_PX, Math.max(HUD_MIN_STRIP_PX, scaled));
}

// What the strip shows. Bars are 0 to 1 (empty to full).
export interface HudModel {
  hpText: string;
  hpFraction: number;
  // The level and XP together, e.g. "Lv 2  XP 30 / 60", or "Lv 3  XP MAX" at the cap (PRD 08, REQ-25).
  levelXpText: string;
  xpFraction: number;
}

// Derives the HUD's values from the whelp's state. Read every frame, so a change shows the same frame.
// At the cap the XP bar is full and the text reads MAX in place of the next threshold (PRD 08).
export function hudModel(stats: WhelpStats): HudModel {
  const next = xpToNextLevel(stats.level);
  if (next === null) {
    return {
      hpText: `HP ${stats.hp} / ${stats.maxHp}`,
      hpFraction: fraction(stats.hp, stats.maxHp),
      levelXpText: `Lv ${stats.level}  XP MAX`,
      xpFraction: 1,
    };
  }
  return {
    hpText: `HP ${stats.hp} / ${stats.maxHp}`,
    hpFraction: fraction(stats.hp, stats.maxHp),
    levelXpText: `Lv ${stats.level}  XP ${stats.xp} / ${next}`,
    xpFraction: fraction(stats.xp, next),
  };
}

// Share of a bar that is filled. A zero or missing total reads as empty, never as a divide-by-zero.
function fraction(value: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, value / total));
}
