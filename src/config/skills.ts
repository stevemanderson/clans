// Skill table (Clan skills 01, REQ-131). No Phaser import, so state code can read it too.
// A skill is used with the SKILL control: hold to charge, rooted, then release (state/skill.ts). A clan names its skill by id
// (config/clans.ts), and the whelp's skill slot holds that id. Adding a skill is one entry here; a new kind of skill is a new
// member of the SkillDef union, a branch in validateSkills (state/skill.ts) and a branch where the scene uses it.
// All values are placeholders, to be tuned in playtesting.
import { LightningDef, lightning } from "./effects";

// Hits every living creature in an arc in front of the whelp, for its Attack total times a multiplier (REQ-144).
export interface SweepSkill {
  kind: "sweep";
  // Multiplies the whelp's Attack total (weapon and clan bonus included). The result is rounded down.
  multiplier: number;
  // How far the arc reaches, in tiles.
  reachTiles: number;
  // Half the arc's width, in degrees, centred on the aim. 90 is a half circle.
  halfAngleDeg: number;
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
} & (SweepSkill | BurstSkill | BoltSkill);

export const SKILL_KINDS: readonly SkillDef["kind"][] = ["sweep", "projectile-burst", "bolt"];

export const SKILLS: readonly SkillDef[] = [
  // Drone's skill: a wide, hard swipe (REQ-144).
  { id: "power-swipe", name: "Power Swipe", chargeSec: 1.5, cooldownSec: 4, kind: "sweep", multiplier: 2, reachTiles: 3, halfAngleDeg: 90 },
  // Cursed's skill: a slow, long charge for a ball that bursts on the first creature or wall it meets (Clan skills 02, REQ-149).
  { id: "fireball", name: "Fireball", chargeSec: 3, cooldownSec: 6, kind: "projectile-burst", multiplier: 2.5, speedPx: 200, reachTiles: 8, burstRadiusTiles: 1.5 },
  // Shadow's skill: an instant bolt down a line that stalls everything it strikes (Clan skills 03, REQ-157).
  { id: "lightning", name: "Lightning", chargeSec: 2, cooldownSec: 5, kind: "bolt", multiplier: 1.5, reachTiles: 8, widthTiles: 1, effect: lightning(1) },
];
