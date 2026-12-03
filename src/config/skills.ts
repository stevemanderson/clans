// Skill table (Clan skills 01, REQ-131). No Phaser import, so state code can read it too.
// A skill is used with the SKILL control: hold to charge, rooted, then release (state/skill.ts). A clan names its skill by id
// (config/clans.ts), and the whelp's skill slot holds that id. Adding a skill is one entry here; a new kind of skill is a new
// member of the SkillDef union, a branch in validateSkills (state/skill.ts) and a branch where the scene uses it.
// All values are placeholders, to be tuned in playtesting.
import { HasteDef, LightningDef, haste, lightning } from "./effects";

// Hits every living creature in an arc in front of the whelp, for its Attack total times a multiplier (REQ-144).
export interface SweepSkill {
  kind: "sweep";
  // Multiplies the whelp's Attack total (weapon and clan bonus included). The result is rounded down.
  multiplier: number;
  // How far the arc reaches, in tiles.
  reachTiles: number;
  // Half the arc's width, in degrees, centred on the aim. 90 is a half circle.
  halfAngleDeg: number;
  // Where its hits come from for a creature's reactive abilities (Monster abilities 01, REQ-MA-2). Left out, physical.
  source?: "physical" | "magic";
}

// Throws a ball along the aim that bursts where it ends, hurting every living creature within the burst radius (Clan skills 02, REQ-148).
export interface BurstSkill {
  kind: "projectile-burst";
  // Multiplies the whelp's Attack total; the same damage to every creature in the burst, rounded down.
  multiplier: number;
  // How fast the ball flies, in pixels per second.
  speedPx: number;
  // How far it flies before it bursts on its own, in tiles.
  reachTiles: number;
  // The burst's radius, in tiles, from the point it bursts at.
  burstRadiusTiles: number;
}

// Strikes at once along the aim, along a straight line up to its reach or the first wall, hitting every living creature on the line and
// applying a lightning effect to each (Clan skills 03, REQ-156).
export interface BoltSkill {
  kind: "bolt";
  // Multiplies the whelp's Attack total; the same damage to every creature on the line, rounded down.
  multiplier: number;
  // How far the bolt reaches, in tiles.
  reachTiles: number;
  // How wide the line is, in tiles. A creature whose centre is within half of it of the line is hit.
  widthTiles: number;
  // The effect each creature hit takes, through the normal path, so resistances count. Built with lightning().
  effect: LightningDef;
}

// Raises the lingering bodies in a ring ahead of the whelp as minions that fight creatures for it (Raise Dead 03, REQ-175).
export interface RaiseSkill {
  kind: "raise";
  // How far ahead of the whelp along the aim the ring's centre is, in tiles.
  distanceTiles: number;
  // The ring's radius, in tiles. A body whose centre is within it can be raised.
  radiusTiles: number;
  // The most bodies one use raises.
  maxRaised: number;
  // The most minions one whelp can have at once.
  minionLimit: number;
  // Seconds a minion lasts before it crumbles.
  minionLifeSec: number;
  // The share of its type's HP a minion rises with, above 0 and up to 1. The result is rounded up.
  hpFraction: number;
}

// Calls minions of the listed creature types beside the whelp at once, with no target and no body needed (Mystic and Summoner clans 02, REQ-MS-7).
export interface SummonSkill {
  kind: "summon";
  // The creature types it can call, by id (config/enemy-types.ts). Each minion is a type picked at random from the list.
  types: readonly string[];
  // How many minions one use calls, at least 1.
  count: number;
  // The most minions one whelp can have at once, raised and summoned together.
  minionLimit: number;
  // Seconds a minion lasts before it crumbles, before any clan attribute lengthens it.
  minionLifeSec: number;
  // The share of its type's HP a minion starts with, above 0 and up to 1. The result is rounded up.
  hpFraction: number;
}

// What a support skill does to each whelp in its ring (Support magic 01, REQ-SUP-1). Haste puts a haste effect on each whelp (slice 02).
export type SupportAction = { kind: "heal"; fraction: number } | { kind: "haste"; effect: HasteDef };

export const SUPPORT_ACTION_KINDS: readonly SupportAction["kind"][] = ["heal", "haste"];

// Acts on every living whelp inside a ring ahead of the caster, the caster included (Support magic 01, REQ-SUP-1, REQ-SUP-2).
export interface SupportSkill {
  kind: "support";
  // What it does to each whelp. Heal restores this share of the whelp's maximum HP, above 0 and up to 1, rounded up (REQ-SUP-3).
  action: SupportAction;
  // How far ahead of the whelp along the aim the ring's centre is, in tiles. Zero or more.
  distanceTiles: number;
  // The ring's radius, in tiles. A whelp whose centre is within it is acted on. Zero or more.
  radiusTiles: number;
  // The colour of the cue drawn at the ring when it is used (REQ-SUP-5), told apart from the effect, clan and join colours by a test.
  color: number;
}

// Each kind carries its own fields, and the id, name and timings every skill has.
export type SkillDef = {
  // The key a clan names it by (config/clans.ts). Unique.
  id: string;
  // The name the Stats tab shows.
  name: string;
  // Seconds the button is held before the skill is ready (REQ-136).
  chargeSec: number;
  // Seconds after a use before another charge can start (REQ-140).
  cooldownSec: number;
} & (SweepSkill | BurstSkill | BoltSkill | RaiseSkill | SummonSkill | SupportSkill);

export const SKILL_KINDS: readonly SkillDef["kind"][] = ["sweep", "projectile-burst", "bolt", "raise", "summon", "support"];

export const SKILLS: readonly SkillDef[] = [
  // Drone's skill: a wide, hard swipe (REQ-144).
  { id: "power-swipe", name: "Power Swipe", chargeSec: 1.5, cooldownSec: 4, kind: "sweep", multiplier: 2, reachTiles: 3, halfAngleDeg: 90 },
  // Cursed's skill: a slow, long charge for a ball that bursts on the first creature or wall it meets (Clan skills 02, REQ-149).
  { id: "fireball", name: "Fireball", chargeSec: 3, cooldownSec: 6, kind: "projectile-burst", multiplier: 2.5, speedPx: 200, reachTiles: 8, burstRadiusTiles: 1.5 },
  // Shadow's skill: an instant bolt down a line that stalls everything it strikes (Clan skills 03, REQ-157).
  { id: "lightning", name: "Lightning", chargeSec: 2, cooldownSec: 5, kind: "bolt", multiplier: 1.5, reachTiles: 8, widthTiles: 1, effect: lightning(1) },
  // Mystic's skill: a full-circle burst that hurts every creature around the whelp (Mystic and Summoner clans 01, REQ-MS-4).
  { id: "arcane-nova", name: "Arcane Nova", chargeSec: 1.5, cooldownSec: 6, kind: "sweep", multiplier: 1.5, reachTiles: 3, halfAngleDeg: 180, source: "magic" },
  // Summoner's skill: calls two slimes beside the whelp, and its minions live longer than any other clan's (Mystic and Summoner clans 02, REQ-MS-7).
  { id: "summon", name: "Summon", chargeSec: 2, cooldownSec: 8, kind: "summon", types: ["blob"], count: 2, minionLimit: 4, minionLifeSec: 20, hpFraction: 1 },
  // Cursed's second skill: raise the bodies in a ring ahead as minions (Raise Dead 03, REQ-176).
  { id: "raise-dead", name: "Raise Dead", chargeSec: 2.5, cooldownSec: 8, kind: "raise", distanceTiles: 4, radiusTiles: 3, maxRaised: 3, minionLimit: 3, minionLifeSec: 20, hpFraction: 0.5 },
  // Mystic's support skill: heals every whelp in a ring ahead of it, itself included (Support magic 01, REQ-SUP-3).
  { id: "heal", name: "Heal", chargeSec: 1.5, cooldownSec: 8, kind: "support", action: { kind: "heal", fraction: 0.4 }, distanceTiles: 2, radiusTiles: 3, color: 0xf4f4ff },
  // Mystic's third skill: every whelp in a ring ahead moves half as fast again for 8 seconds (Support magic 02, REQ-SUP-9, REQ-SUP-12).
  { id: "haste", name: "Haste", chargeSec: 1.5, cooldownSec: 12, kind: "support", action: { kind: "haste", effect: haste(1) }, distanceTiles: 2, radiusTiles: 3, color: 0xffc4b0 },
];
