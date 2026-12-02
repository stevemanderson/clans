// Minions (Raise Dead 03). No Phaser import, so state code can read it too. Values are placeholders, to be tuned in playtesting.
// How long a minion lives, how many it can have and how much HP it rises with are the skill's (config/skills.ts).

// How far a minion sees a creature to go for, in tiles, when a wall does not stand between them (REQ-181).
export const MINION_SIGHT_TILES = 6;
// A minion with nothing to fight follows its whelp and stops this close to it, in tiles (REQ-181).
export const MINION_FOLLOW_TILES = 2;
// Seconds at the end of its life over which a minion fades (REQ-186).
export const MINION_FADE_SEC = 3;
// The pale mint glow behind a minion, the Cursed clan's marking colour (REQ-186).
export const MINION_GLOW_COLOR = 0xb6f2dc;
// The cue when a use raises nothing, or a support skill changes no one (Support magic 01, REQ-SUP-4): the ring's colour as it flashes out (REQ-179).
export const NOTHING_RAISED_COLOR = 0x9aa3a0;
