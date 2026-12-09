// The skill tree of each clan (Skill tree 02 and 03, REQ-TREE-4, REQ-TREE-6, REQ-TREE-9). No Phaser import, so state code can read it
// too. Checked at startup by validateSkillTrees() in state/skillTree.ts. A clan with no entry gets a tree made from its skill list, all
// unlocked. Costs and numbers are placeholders, to be tuned in playtesting.
import type { ClanAttribute } from "./clans";
import { poison } from "./effects";
import type { WhelpStatKey } from "./stats";

// What every node has.
interface NodeBase {
  // Unique in its tree, and what a save holds once bought. A skill node's id is its skill's id.
  id: string;
  // One line the Skills tab shows, so a point is never spent blind. Empty in a tree made from a skill list.
  does: string;
  // Skill points to unlock it. A node with no requirements costs 0 and is unlocked from the start.
  cost: number;
  // The ids of the nodes that must all be unlocked first.
  needs: readonly string[];
  // Where the Skills tab draws it, from 1.
  row: number;
  col: number;
}

// Grants a skill from the clan's own list.
export interface SkillNode extends NodeBase {
  kind: "skill";
  skill: string;
}

// One change an upgrade makes: `add` is added to the named number of the skill (a negative one shortens a cooldown or a charge).
export interface SkillChange {
  field: string;
  add: number;
}

// Changes the numbers of one skill for every use of it, once unlocked, whether or not that skill is the one carried.
export interface UpgradeNode extends NodeBase {
  kind: "upgrade";
  // The name the tab shows.
  name: string;
  // The id of the skill it changes, which a skill node of this tree grants.
  target: string;
  changes: readonly SkillChange[];
}

// A flat bonus to one of the four stats, on top of the points spent and the growth stage (Skill tree 04, REQ-TREE-6).
export interface StatBonus {
  kind: "stat-bonus";
  stat: WhelpStatKey;
  add: number;
}

// What a passive gives the whole whelp: one of the clan attribute kinds, or a stat bonus.
export type PassiveEffect = ClanAttribute | StatBonus;

// A permanent bonus to the whole whelp once unlocked, whichever skill it carries. The same kind as a clan attribute adds to it.
export interface PassiveNode extends NodeBase {
  kind: "passive";
  // The name the tab shows.
  name: string;
  effect: PassiveEffect;
}

export type TreeNode = SkillNode | UpgradeNode | PassiveNode;

export const TREE_NODE_KINDS: readonly TreeNode["kind"][] = ["skill", "upgrade", "passive"];

const skill = (id: string, cost: number, needs: readonly string[], row: number, col: number, does: string): TreeNode => ({ id, kind: "skill", skill: id, cost, needs, row, col, does });
const upgrade = (id: string, name: string, target: string, changes: readonly SkillChange[], cost: number, needs: readonly string[], row: number, col: number, does: string): TreeNode => ({ id, kind: "upgrade", name, target, changes, cost, needs, row, col, does });

const passive = (id: string, name: string, effect: PassiveEffect, cost: number, needs: readonly string[], row: number, col: number, does: string): TreeNode => ({ id, kind: "passive", name, effect, cost, needs, row, col, does });

export const SKILL_TREES: Readonly<Record<string, readonly TreeNode[]>> = {
  shadow: [
    skill("lightning", 0, [], 1, 2, "A bolt down a line that stalls what it strikes."),
    upgrade("long-bolt", "Long Bolt", "lightning", [{ field: "reachTiles", add: 2 }], 2, ["lightning"], 2, 1, "Lightning reaches 2 tiles further."),
    passive("venom", "Venom", { kind: "on-hit-effect", effect: poison(0.1) }, 3, ["lightning"], 2, 2, "Poison chance on every hit +10%."),
    upgrade("broad-bolt", "Broad Bolt", "lightning", [{ field: "widthTiles", add: 0.5 }], 2, ["long-bolt"], 3, 1, "Lightning is half a tile wider."),
    passive("fleet", "Fleet", { kind: "stat-bonus", stat: "speed", add: 1 }, 2, ["lightning"], 2, 3, "Speed +1."),
    upgrade("storm-call", "Storm Call", "lightning", [{ field: "cooldownSec", add: -1 }], 3, ["venom"], 3, 2, "Lightning cools down 1 second sooner."),
  ],
  drone: [
    skill("power-swipe", 0, [], 1, 2, "A wide, hard swipe in front of you."),
    upgrade("long-swipe", "Long Swipe", "power-swipe", [{ field: "reachTiles", add: 1 }], 2, ["power-swipe"], 2, 1, "Power Swipe reaches 1 tile further."),
    upgrade("quick-swipe", "Quick Swipe", "power-swipe", [{ field: "cooldownSec", add: -1 }], 2, ["power-swipe"], 2, 3, "Power Swipe cools down 1 second sooner."),
    upgrade("crushing-swipe", "Crushing Swipe", "power-swipe", [{ field: "multiplier", add: 0.5 }], 3, ["long-swipe"], 3, 1, "Power Swipe hits half as hard again."),
    passive("thick-scales", "Thick Scales", { kind: "stat-bonus", stat: "defence", add: 2 }, 2, ["power-swipe"], 2, 2, "Defence +2."),
    passive("weapon-master", "Weapon Master", { kind: "weapon-bonus", weapons: ["sword", "pike"], multiplier: 1.25 }, 3, ["thick-scales"], 3, 2, "Sword and pike Attack bonus +25%."),
  ],
  cursed: [
    skill("fireball", 0, [], 1, 2, "A ball of fire that bursts where it lands."),
    skill("raise-dead", 1, ["fireball"], 2, 2, "Raise fallen creatures to fight for you."),
    upgrade("wide-blast", "Wide Blast", "fireball", [{ field: "burstRadiusTiles", add: 0.5 }], 2, ["fireball"], 2, 1, "Fireball bursts half a tile wider."),
    upgrade("quick-flame", "Quick Flame", "fireball", [{ field: "chargeSec", add: -0.5 }], 2, ["fireball"], 2, 3, "Fireball charges half a second faster."),
    upgrade("hellfire", "Hellfire", "fireball", [{ field: "multiplier", add: 0.5 }], 3, ["wide-blast"], 3, 1, "Fireball hits harder."),
    upgrade("horde", "Horde", "raise-dead", [{ field: "maxRaised", add: 1 }, { field: "minionLimit", add: 1 }], 3, ["raise-dead"], 3, 2, "Raise one more at a time, and keep one more."),
    passive("restless-dead", "Restless Dead", { kind: "minion-life", increase: 0.25 }, 2, ["raise-dead"], 3, 3, "Your minions live 25% longer."),
  ],
  mystic: [
    skill("arcane-nova", 0, [], 1, 2, "A burst that hurts every creature around you."),
    skill("heal", 1, ["arcane-nova"], 2, 2, "Heal the whelps in a ring ahead, you included."),
    skill("haste", 2, ["heal"], 3, 2, "Speed up the whelps in a ring ahead, you included."),
    upgrade("wide-nova", "Wide Nova", "arcane-nova", [{ field: "reachTiles", add: 1 }], 2, ["arcane-nova"], 2, 1, "Arcane Nova reaches 1 tile further."),
    upgrade("wide-mending", "Wide Mending", "heal", [{ field: "radiusTiles", add: 1 }], 2, ["heal"], 3, 3, "Heal covers a ring 1 tile wider."),
    passive("vigour", "Vigour", { kind: "stat-bonus", stat: "maxHp", add: 5 }, 2, ["arcane-nova"], 2, 3, "Max HP +5."),
    passive("focus", "Focus", { kind: "skill-cooldown", reduction: 0.1 }, 3, ["wide-nova"], 3, 1, "Skill cooldowns 10% shorter."),
  ],
  summoner: [
    skill("summon", 0, [], 1, 2, "Call slimes to fight beside you."),
    upgrade("greater-horde", "Greater Horde", "summon", [{ field: "minionLimit", add: 2 }], 2, ["summon"], 2, 1, "Keep 2 more slimes at once."),
    upgrade("pack-call", "Pack Call", "summon", [{ field: "count", add: 1 }], 3, ["greater-horde"], 3, 1, "Call one more slime each time."),
    passive("lasting-bond", "Lasting Bond", { kind: "minion-life", increase: 0.25 }, 2, ["summon"], 2, 2, "Your minions live 25% longer."),
    passive("tough-hide", "Tough Hide", { kind: "stat-bonus", stat: "maxHp", add: 5 }, 2, ["summon"], 2, 3, "Max HP +5."),
    upgrade("quick-call", "Quick Call", "summon", [{ field: "cooldownSec", add: -2 }], 3, ["lasting-bond"], 3, 2, "Summon cools down 2 seconds sooner."),
  ],
};
