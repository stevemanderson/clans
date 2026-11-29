// Attack constants (PRD 07). No Phaser import, so state code can read them too.
// All values are placeholders, to be tuned in playtesting.
// The damage per hit is the whelp's Attack stat, in config/stats.ts (PRD 11).

// Reach of the whelp's attack, in pixels, centre to centre. Inclusive at the edge.
export const ATTACK_RANGE_PX = 24;

// Seconds between swings. Holding the attack button swings again each time this runs out. A press during the cooldown is ignored.
export const ATTACK_COOLDOWN_SEC = 0.5;
