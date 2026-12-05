// Wild creature constants (PRD 06). One creature type for now. No Phaser import, so state code can read them too.

// Spawn points in tile coordinates, one creature each, and the enemy type each names (PRD 12, REQ-38). The creature takes its stats
// from that type in config/enemy-types.ts; an unknown type fails at startup. Each spawn must be an open tile, not the whelp's spawn tile,
// and not listed twice (checked at startup by validateCreatureSpawns in state/creature.ts). Placeholder positions, to be tuned in playtesting.
// Several creatures give the XP loop more fights to test (PRD 08).
export const CREATURE_SPAWNS: ReadonlyArray<{ col: number; row: number; type: string }> = [
  { col: 30, row: 8, type: "blob" },
  { col: 8, row: 14, type: "blob" },
  { col: 30, row: 22, type: "blob" },
  { col: 8, row: 24, type: "blob" },
];

// Sprite size in pixels, square. Same as the whelp, so contact is a box overlap like the whelp's obstacle test.
export const CREATURE_SIZE = 12;

// The placeholder sprite's colours: the outline, the body (unless the enemy type sets its own colour) and the eyes. The sprite (entities/Creature.ts)
// and the Bestiary's portraits (state/portrait.ts) both draw from them.
export const CREATURE_OUTLINE_COLOR = 0x101a1c;
export const CREATURE_BODY_COLOR = 0x3fb8a0;
export const CREATURE_EYE_COLOR = 0xffffff;

// Distance in pixels, centre to centre, at which the creature turns to engage the whelp. Placeholder.
export const CREATURE_ENGAGE_RANGE_PX = 48;

// While roaming, the creature picks a new target tile after this many seconds, or when it reaches the current one.
// This also frees it when it is stuck against an obstacle. Placeholder.
export const CREATURE_RETARGET_SEC = 4;

// An engaged creature that makes no progress for this long (wedged on a wall corner) gives up the fight.
// It stays out of the fight until the whelp leaves its range. Placeholder.
export const CREATURE_STUCK_SEC = 1;

// The minimum time between two contact hits. Placeholder, to be tuned in playtesting. The damage of each hit is the type's (config/enemy-types.ts).
export const CREATURE_CONTACT_COOLDOWN_SEC = 1;

// Hit points are the type's (config/enemy-types.ts). A creature is defeated at 0 and removed from the map (PRD 07).
// A defeated creature returns at full HP after a random delay in this range, at a random open tile (same-screen-multiplayer-03).
// Placeholders, to be tuned in playtesting.
export const CREATURE_RESPAWN_MIN_SEC = 4;
export const CREATURE_RESPAWN_MAX_SEC = 12;
