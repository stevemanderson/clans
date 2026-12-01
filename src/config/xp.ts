// XP and level constants (PRD 08). No Phaser import, so state code can read them too.
// All values are placeholders, to be tuned in playtesting.

// XP granted for each creature the whelp defeats (REQ-23).
export const XP_PER_DEFEAT = 10;

// Total XP the whelp needs to reach each level, keyed by level (REQ-24). Level 1 needs none, so it is not listed.
// These totals are cumulative: the whelp's XP only grows, and each threshold is the XP it must reach.
export const LEVEL_XP_THRESHOLDS: Readonly<Record<number, number>> = {
  2: 30,
  3: 60,
};

// There is no level cap for now. A level past the last one listed above needs this much more XP than the level before it.
export const XP_PER_LEVEL_BEYOND_TABLE = 30;
