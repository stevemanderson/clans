// Passive nodes (Skill tree 04, REQ-TREE-6): what a whelp's unlocked passives give it. Pure functions with no Phaser import.
// A passive that is a clan attribute is merged into the clan's own, so every rule that reads a clan's attributes reads it too. The same
// kind adds together: Shadow's 25% poison and a +10% passive are one 35% roll.
import { Clan, ClanAttribute, CLANS } from "../config/clans";
import { PassiveNode, SKILL_TREES, TreeNode } from "../config/skill-trees";
import { WhelpStatKey } from "../config/stats";
import { findClan } from "./clans";
import { isUnlocked, treeFor, TreeMember } from "./skillTree";
import { WhelpStats } from "./whelpStats";

type Trees = Readonly<Record<string, readonly TreeNode[]>>;

export type StatBonuses = Partial<Record<WhelpStatKey, number>>;

// The whelp's unlocked passive nodes, in tree order.
export function passivesOf(member: Pick<TreeMember, "clan" | "unlocked">, clans: readonly Clan[] = CLANS, trees: Trees = SKILL_TREES): PassiveNode[] {
  return treeFor(findClan(member.clan, clans), trees).filter((n): n is PassiveNode => n.kind === "passive" && isUnlocked(member, n));
}

// The stat bonuses of the whelp's passives, summed per stat.
export function statBonuses(member: Pick<TreeMember, "clan" | "unlocked">, clans: readonly Clan[] = CLANS, trees: Trees = SKILL_TREES): StatBonuses {
  const out: StatBonuses = {};
  for (const n of passivesOf(member, clans, trees)) {
    if (n.effect.kind === "stat-bonus") {
      out[n.effect.stat] = (out[n.effect.stat] ?? 0) + n.effect.add;
    }
  }
  return out;
}

// The largest Max HP bonus any clan's passives can give, for the save's bound on saved HP.
export function largestMaxHpBonus(trees: Trees = SKILL_TREES): number {
  return Math.max(0, ...Object.values(trees).map((tree) => tree.reduce((sum, n) => sum + (n.kind === "passive" && n.effect.kind === "stat-bonus" && n.effect.stat === "maxHp" ? n.effect.add : 0), 0)));
}

const sameWeapons = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// The attribute with another of the same kind added in, or null when they are not the same kind of thing. Poison chances, weapon bonus
// percentages, cooldown shares and minion life shares add; a chance and a share stay under their ceilings.
function addAttribute(base: ClanAttribute, more: ClanAttribute): ClanAttribute | null {
  if (base.kind === "on-hit-effect" && more.kind === "on-hit-effect" && base.effect.kind === more.effect.kind) {
    return { kind: "on-hit-effect", effect: { ...base.effect, chance: Math.min(1, base.effect.chance + more.effect.chance) } };
  }
  if (base.kind === "weapon-bonus" && more.kind === "weapon-bonus" && sameWeapons(base.weapons, more.weapons)) {
    return { ...base, multiplier: base.multiplier + (more.multiplier - 1) };
  }
  if (base.kind === "skill-cooldown" && more.kind === "skill-cooldown") {
    return { kind: "skill-cooldown", reduction: Math.min(0.95, base.reduction + more.reduction) };
  }
  if (base.kind === "minion-life" && more.kind === "minion-life") {
    return { kind: "minion-life", increase: base.increase + more.increase };
  }
  return null;
}

// The clan as this whelp is: its attributes with every unlocked passive's merged in. A copy; the table is never changed.
export function whelpClan(member: Pick<TreeMember, "clan" | "unlocked">, clans: readonly Clan[] = CLANS, trees: Trees = SKILL_TREES): Clan {
  const clan = findClan(member.clan, clans);
  const attributes: ClanAttribute[] = [...clan.attributes];
  for (const n of passivesOf(member, clans, trees)) {
    if (n.effect.kind === "stat-bonus") {
      continue;
    }
    const more = n.effect;
    const at = attributes.findIndex((a) => addAttribute(a, more) !== null);
    if (at >= 0) {
      attributes[at] = addAttribute(attributes[at]!, more)!;
    } else {
      attributes.push(more);
    }
  }
  return { ...clan, attributes };
}

// Sets the whelp's stat bonuses from its passives. Returns the Max HP gained, so a passive bought now can add that to current HP as a
// spent point does and a whelp is never healed by it.
export function refreshPassives(member: Pick<TreeMember, "clan" | "unlocked"> & { stats: WhelpStats }, clans: readonly Clan[] = CLANS, trees: Trees = SKILL_TREES): number {
  const before = member.stats.bonus?.maxHp ?? 0;
  member.stats.bonus = statBonuses(member, clans, trees);
  return (member.stats.bonus.maxHp ?? 0) - before;
}
