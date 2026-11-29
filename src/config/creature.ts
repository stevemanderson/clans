// Wild creature constants (PRD 06). One creature type for now. No Phaser import, so state code can read them too.

// Spawn points in tile coordinates, one creature each. Each must be an open tile, not the whelp's spawn tile, and not listed twice
// (checked at startup by validateCreatureSpawns in state/creature.ts). Placeholder positions, to be tuned in playtesting.
// Several creatures give the XP loop more fights to test (PRD 08).
export const CREATURE_SPAWNS: ReadonlyArray<{ col: number; row: number }> = [
  { col: 30, row: 8 },
  { col: 8, row: 14 },
  { col: 30, row: 22 },
  { col: 8, row: 24 },
];

// Sprite size in pixels, square. Same as the whelp, so contact is a box overlap like the whelp's obstacle test.
export const CREATURE_SIZE = 12;

// Distance in pixels, centre to centre, at which the creature turns to engage the whelp. Placeholder.
export const CREATURE_ENGAGE_RANGE_PX = 48;

// Speeds in pixels per second. Placeholders, to be tuned in playtesting. Slower than the whelp, so it can be outrun.
export const CREATURE_ROAM_SPEED = 20;
export const CREATURE_ENGAGE_SPEED = 40;

// While roaming, the creature picks a new target tile after this many seconds, or when it reaches the current one.
// This also frees it when it is stuck against an obstacle. Placeholder.
export const CREATURE_RETARGET_SEC = 4;

// An engaged creature that makes no progress for this long (wedged on a wall corner) gives up the fight.
// It stays out of the fight until the whelp leaves its range. Placeholder.
export const CREATURE_STUCK_SEC = 1;

// Contact damage to the whelp, and the minimum time between two hits. Placeholders, to be tuned in playtesting.
export const CREATURE_CONTACT_DAMAGE = 1;
export const CREATURE_CONTACT_COOLDOWN_SEC = 1;

// Hit points. The creature is defeated at 0 and removed from the map; it returns at full HP when the whelp respawns (PRD 07).
export const CREATURE_MAX_HP = 6;
