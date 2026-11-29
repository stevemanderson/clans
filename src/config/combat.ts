// Combat constants (PRD 07, PRD 13). No Phaser import, so state code can read them too.
// All values are placeholders, to be tuned in playtesting.
// The reach and cooldown of each weapon are in config/weapons.ts (PRD 14). The damage per hit is the whelp's Attack stat plus the weapon's modifier.

// Half-angle of the aim cone, in degrees, centred on the aim direction (PRD 13, REQ-42). A creature inside the cone
// (and in reach) can be hit. Placeholder, 45 degrees to start; tune in playtesting.
export const AIM_CONE_HALF_ANGLE_DEG = 45;
