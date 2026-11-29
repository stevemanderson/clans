// Whelp stat constants (PRD 11). No Phaser import, so state code can read them too.
// All values are placeholders, to be tuned in playtesting.

export type WhelpStatKey = "maxHp" | "attack" | "defence";

// The stats in the order the Stats tab lists them. Up and down pick through this list (REQ-34).
export const WHELP_STAT_ORDER: readonly WhelpStatKey[] = ["maxHp", "attack", "defence"];

// Names shown on the Stats tab.
export const WHELP_STAT_LABELS: Readonly<Record<WhelpStatKey, string>> = {
  maxHp: "Max HP",
  attack: "Attack",
  defence: "Defence",
};

// Starting value of each stat (REQ-32). A new game starts with these.
export const WHELP_START_STATS: Readonly<Record<WhelpStatKey, number>> = {
  maxHp: 10,
  attack: 2,
  defence: 0,
};

// How much one spent point raises each stat (REQ-32).
export const WHELP_STAT_PER_POINT: Readonly<Record<WhelpStatKey, number>> = {
  maxHp: 2,
  attack: 1,
  defence: 1,
};
