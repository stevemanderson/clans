// Whelp stat constants (PRD 11). No Phaser import, so state code can read them too.
// All values are placeholders, to be tuned in playtesting.

export type WhelpStatKey = "maxHp" | "attack" | "defence" | "speed";

// The stats in the order the Stats tab lists them. Up and down pick through this list (REQ-34). Speed comes last (PRD 15, REQ-51).
export const WHELP_STAT_ORDER: readonly WhelpStatKey[] = ["maxHp", "attack", "defence", "speed"];

// Names shown on the Stats tab.
export const WHELP_STAT_LABELS: Readonly<Record<WhelpStatKey, string>> = {
  maxHp: "Max HP",
  attack: "Attack",
  defence: "Defence",
  speed: "Speed",
};

// Starting value of each stat (REQ-32, REQ-49). A new game starts with these. Speed is a plain number; config/whelp.ts turns it into pixels per second.
export const WHELP_START_STATS: Readonly<Record<WhelpStatKey, number>> = {
  maxHp: 10,
  attack: 2,
  defence: 0,
  speed: 10,
};

// Base Range of the whelp, in tiles (PRD 17, REQ-66). It has no points to spend. Its Range total adds the equipped weapon's Range.
export const WHELP_BASE_RANGE = 0;

// How much one spent point raises each stat (REQ-32, REQ-49).
export const WHELP_STAT_PER_POINT: Readonly<Record<WhelpStatKey, number>> = {
  maxHp: 2,
  attack: 1,
  defence: 1,
  speed: 1,
};
