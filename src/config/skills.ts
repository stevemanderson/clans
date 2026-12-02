// Skill table (Clan skills 01, REQ-131). No Phaser import, so state code can read it too.
// A skill is used with the SKILL control: hold to charge, rooted, then release (state/skill.ts). A clan names its skill by id
// (config/clans.ts), and the whelp's skill slot holds that id. Adding a skill is one entry here; a new kind of skill is a new
// member of the SkillDef union, a branch in validateSkills (state/skill.ts) and a branch where the scene uses it.
// All values are placeholders, to be tuned in playtesting.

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
} & SweepSkill;

export const SKILL_KINDS: readonly SkillDef["kind"][] = ["sweep"];

export const SKILLS: readonly SkillDef[] = [
  // Drone's skill: a wide, hard swipe (REQ-144).
  { id: "power-swipe", name: "Power Swipe", chargeSec: 1.5, cooldownSec: 4, kind: "sweep", multiplier: 2, reachTiles: 3, halfAngleDeg: 90 },
];
