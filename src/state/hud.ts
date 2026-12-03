import { HUD_COMPACT_BELOW_PX, HUD_MAX_STRIP_PX, HUD_MIN_STRIP_PX, HUD_STRIP_RATIO } from "../config/hud";
import { xpToNextLevel } from "./xp";
import { maxHpTotal, WhelpStats } from "./whelpStats";
import { levelStageText } from "./stage";
import { EFFECT_KINDS, EffectKind } from "../config/effects";
import type { ActiveEffects } from "./effects";

// Pure HUD rules (PRD 04, REQ-34). No Phaser import, so the values can be checked without a renderer.

// Height of the bottom status strip, in screen pixels, for a viewport of this height. One band holds every whelp's strip.
export function stripHeight(viewportHeight: number): number {
  const scaled = Math.round(viewportHeight * HUD_STRIP_RATIO);
  return Math.min(HUD_MAX_STRIP_PX, Math.max(HUD_MIN_STRIP_PX, scaled));
}

// One whelp's share of the strip band, in screen pixels from the left edge.
export interface HudSlot {
  x: number;
  width: number;
}

// Splits the band into one equal slot per joined whelp, left to right. The last slot takes any leftover pixels (REQ-34).
export function hudSlots(count: number, width: number): HudSlot[] {
  const n = Math.max(1, count);
  const slots: HudSlot[] = [];
  for (let i = 0; i < n; i++) {
    const x = Math.floor((i * width) / n);
    const right = Math.floor(((i + 1) * width) / n);
    slots.push({ x, width: right - x });
  }
  return slots;
}

// True when a slot is too narrow for the full text. Four whelps on a phone are in this case (REQ-34).
export function isCompactSlot(slotWidth: number): boolean {
  return slotWidth < HUD_COMPACT_BELOW_PX;
}

// What a whelp's strip shows. Bars are 0 to 1 (empty to full).
export interface HudModel {
  hpText: string;
  hpFraction: number;
  // The level, stage and XP together, e.g. "Lv 2 Welp  XP 30 / 60" (PRD 08, REQ-25; Growth stages, REQ-7).
  levelXpText: string;
  xpFraction: number;
  // Whether this whelp's strip shows the ready mark (Academy and Trials 06, REQ-80): placeholder, the word READY.
  ready: boolean;
  // The effects on the whelp, in EFFECT_KINDS order (Status effects 02, REQ-118). The strip shows one icon for each.
  effects: EffectKind[];
  // The skill's cooldown as the strip shows it, e.g. "SKILL 3s", or empty when it is ready or the whelp has none (Clan skills 01, REQ-140).
  skillText: string;
}

// Derives a whelp's HUD values from its state. Read every frame, so a change shows the same frame.
// At the cap the XP bar is full and the text reads MAX in place of the next threshold (PRD 08).
// `compact` gives the short text for a narrow slot (PRD 02): "HP 12/20" and "Lv2 30/60".
export function hudModel(stats: WhelpStats, compact = false, ready = false, active: ActiveEffects = {}, skillCooldownSec = 0): HudModel {
  const effects = EFFECT_KINDS.filter((k) => active[k] !== undefined);
  const next = xpToNextLevel(stats.level);
  const maxHp = maxHpTotal(stats);
  const hpText = compact ? `HP ${stats.hp}/${maxHp}` : `HP ${stats.hp} / ${maxHp}`;
  const hpFraction = fraction(stats.hp, maxHp);
  return {
    hpText,
    hpFraction,
    levelXpText: compact ? `${levelStageText(stats.level, true)} ${stats.xp}/${next}` : `${levelStageText(stats.level)}  XP ${stats.xp} / ${next}`,
    xpFraction: fraction(stats.xp, next),
    ready,
    effects,
    skillText: skillCooldownSec > 0 ? `SKILL ${Math.ceil(skillCooldownSec)}s` : "",
  };
}

// Share of a bar that is filled. A zero or missing total reads as empty, never as a divide-by-zero.
function fraction(value: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, value / total));
}
