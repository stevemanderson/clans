// Skill tree rules (Skill tree 02, REQ-TREE-3 to REQ-TREE-5): the tree of a clan, what a whelp has unlocked, its points left
// and unlocking, and the table's checks. Pure functions with no Phaser import.
import { Clan, CLANS } from "../config/clans";
import { SKILL_TREES, SkillChange, TREE_NODE_KINDS, TreeNode, UpgradeNode } from "../config/skill-trees";
import { WHELP_STAT_ORDER } from "../config/stats";
import { WEAPONS } from "../config/weapons";
import { SKILLS, SkillDef } from "../config/skills";
import { clanSkillIds, findClan, validateClanAttribute } from "./clans";
import { findSkill, validateSkills } from "./skill";
import { earnedPoints } from "./skillPoints";

type Trees = Readonly<Record<string, readonly TreeNode[]>>;

// What the rules read of a party member.
export interface TreeMember {
  clan: string;
  earnedGoals: readonly string[];
  // The ids of the nodes bought. Free nodes are not listed: they are always unlocked.
  unlocked: string[];
}

// The clan's tree. A clan with no entry gets one from its skill list, every skill free, in one row.
export function treeFor(clan: Pick<Clan, "id" | "skills">, trees: Trees = SKILL_TREES): readonly TreeNode[] {
  return trees[clan.id] ?? clanSkillIds(clan).map((id, i): TreeNode => ({ id, kind: "skill", skill: id, cost: 0, needs: [], row: 1, col: i + 1, does: "" }));
}

export function isFree(node: TreeNode): boolean {
  return node.cost === 0 && node.needs.length === 0;
}

export function isUnlocked(member: Pick<TreeMember, "unlocked">, node: TreeNode): boolean {
  return isFree(node) || member.unlocked.includes(node.id);
}

// The points a whelp has left: what its goals pay now, less what its bought nodes cost now, never below zero.
export function skillBalance(member: TreeMember, tree: readonly TreeNode[] = treeFor(findClan(member.clan))): number {
  const spent = tree.reduce((sum, n) => sum + (member.unlocked.includes(n.id) ? n.cost : 0), 0);
  return Math.max(0, earnedPoints(member) - spent);
}

// Unlocked; available (every requirement unlocked, whether or not it can be paid for); or locked.
export type NodeState = "unlocked" | "available" | "locked";

export function nodeState(member: Pick<TreeMember, "unlocked">, node: TreeNode, tree: readonly TreeNode[]): NodeState {
  if (isUnlocked(member, node)) {
    return "unlocked";
  }
  const met = node.needs.every((id) => tree.some((n) => n.id === id && isUnlocked(member, n)));
  return met ? "available" : "locked";
}

// Buys a node, all or nothing: returns false and changes nothing unless it is available and the whelp has its cost.
export function unlockNode(member: TreeMember, nodeId: string, tree: readonly TreeNode[] = treeFor(findClan(member.clan))): boolean {
  const node = tree.find((n) => n.id === nodeId);
  if (!node || nodeState(member, node, tree) !== "available" || skillBalance(member, tree) < node.cost) {
    return false;
  }
  member.unlocked.push(node.id);
  return true;
}

// Whether an unlocked node of the clan's tree grants this skill.
export function hasSkill(member: Pick<TreeMember, "clan" | "unlocked">, skillId: string, clans: readonly Clan[] = CLANS, trees: Trees = SKILL_TREES): boolean {
  return treeFor(findClan(member.clan, clans), trees).some((n) => n.kind === "skill" && n.skill === skillId && isUnlocked(member, n));
}

// What the tab calls a node: its skill's name, or an upgrade's or passive's own.
export function nodeName(node: TreeNode): string {
  return node.kind === "skill" ? findSkill(node.skill).name : node.name;
}

// The skill as this whelp uses it (REQ-TREE-6): the table's entry with every unlocked upgrade of it added in, in tree order. The clan's
// attributes are applied on top of this (clanSkillDef). A copy, so the table is never changed.
export function skillDefFor(member: Pick<TreeMember, "clan" | "unlocked">, skillId: string, clans: readonly Clan[] = CLANS, trees: Trees = SKILL_TREES, table: readonly SkillDef[] = SKILLS): SkillDef {
  const upgrades = treeFor(findClan(member.clan, clans), trees).filter((n): n is UpgradeNode => n.kind === "upgrade" && n.target === skillId && isUnlocked(member, n));
  return upgradedSkill(findSkill(skillId, table), upgrades.flatMap((n) => n.changes));
}

// A copy of the skill with each change added to its number. Always a copy, so what a whelp holds is never the table's own entry.
export function upgradedSkill(def: SkillDef, changes: readonly SkillChange[]): SkillDef {
  const out = { ...def } as Record<string, unknown>;
  for (const { field, add } of changes) {
    out[field] = (out[field] as number) + add;
  }
  return out as unknown as SkillDef;
}

// The line under the tree about the node the cursor is on: where it stands, and what confirm would do.
export function nodeStatusText(member: TreeMember, node: TreeNode, tree: readonly TreeNode[], equipped: string | null, nameOf: (id: string) => string): string {
  const state = nodeState(member, node, tree);
  if (state === "unlocked") {
    return node.kind !== "skill" ? "Unlocked" : node.skill === equipped ? "Equipped" : "Unlocked: confirm to equip";
  }
  if (state === "locked") {
    const missing = node.needs.filter((id) => !tree.some((n) => n.id === id && isUnlocked(member, n)));
    return `Locked (${node.cost} SP): needs ${missing.map(nameOf).join(" and ")}`;
  }
  return skillBalance(member, tree) >= node.cost ? `Confirm to unlock for ${node.cost} SP` : `Costs ${node.cost} SP: not enough`;
}

// Checks every tree at startup (REQ-TREE-4). Every error names the clan and the node.
export function validateSkillTrees(trees: Trees = SKILL_TREES, clans: readonly Clan[] = CLANS, skills: readonly SkillDef[] = SKILLS): void {
  for (const [clanId, tree] of Object.entries(trees)) {
    const clan = clans.find((c) => c.id === clanId);
    if (!clan) {
      throw new Error(`config/skill-trees.ts has a tree for "${clanId}", which is no clan in config/clans.ts.`);
    }
    const fail = (node: string, problem: string): never => {
      throw new Error(`The ${clanId} skill tree, node "${node}": ${problem} Fix config/skill-trees.ts.`);
    };
    const byId = new Map<string, TreeNode>();
    const cells = new Set<string>();
    const granted = new Set<string>();
    for (const node of tree) {
      if (byId.has(node.id)) fail(node.id, "its id is used twice.");
      byId.set(node.id, node);
      if (!(TREE_NODE_KINDS as readonly string[]).includes(node.kind)) fail(node.id, `unknown kind "${String(node.kind)}". Use ${TREE_NODE_KINDS.join(" or ")}.`);
      if (node.kind === "skill") {
        if (node.id !== node.skill) fail(node.id, "a skill node's id must be its skill's id.");
        if (!skills.some((s) => s.id === node.skill)) fail(node.id, `there is no skill "${node.skill}".`);
        if (!clanSkillIds(clan).includes(node.skill)) fail(node.id, `"${node.skill}" is not in the clan's skill list.`);
        granted.add(node.skill);
      } else if (node.kind === "upgrade") {
        if (typeof node.name !== "string" || node.name.trim() === "") fail(node.id, "an upgrade needs a name.");
        if (node.needs.length === 0) fail(node.id, "an upgrade must require a node, or it would apply from the start.");
        if (node.changes.length === 0) fail(node.id, "an upgrade must change something.");
      } else if (node.kind === "passive") {
        if (typeof node.name !== "string" || node.name.trim() === "") fail(node.id, "a passive needs a name.");
        if (node.needs.length === 0) fail(node.id, "a passive must require a node, or it would apply from the start.");
        const effect = node.effect as { kind?: unknown; stat?: unknown; add?: unknown } | null;
        if (effect?.kind === "stat-bonus") {
          if (!(WHELP_STAT_ORDER as readonly unknown[]).includes(effect.stat)) fail(node.id, `it gives a bonus to "${String(effect.stat)}", which is no stat. Use ${WHELP_STAT_ORDER.join(", ")}.`);
          if (!(typeof effect.add === "number" && Number.isFinite(effect.add) && effect.add > 0)) fail(node.id, "its stat bonus must be a number above 0.");
        } else {
          try {
            validateClanAttribute(node.effect as never, "its effect", WEAPONS);
          } catch (e) {
            fail(node.id, `${(e as Error).message}`);
          }
        }
      }
      if (!Number.isInteger(node.cost) || node.cost < 0) fail(node.id, "its cost must be a whole number of 0 or more.");
      if (!Number.isInteger(node.row) || !Number.isInteger(node.col) || node.row < 1 || node.col < 1) fail(node.id, "its row and column must be whole numbers of 1 or more.");
      const cell = `${node.row},${node.col}`;
      if (cells.has(cell)) fail(node.id, `another node is already at row ${node.row}, column ${node.col}.`);
      cells.add(cell);
      if (node.needs.length === 0 && node.cost !== 0) fail(node.id, "it has no requirements, so nothing leads to it; it must cost 0 or require a node.");
      if (new Set(node.needs).size !== node.needs.length) fail(node.id, "it requires a node twice.");
    }
    // Every chain of requirements must end at a node with none, so a cycle is refused.
    const done = new Set<string>();
    const visit = (node: TreeNode, path: Set<string>): void => {
      if (done.has(node.id)) return;
      if (path.has(node.id)) fail(node.id, "its requirements lead back to itself.");
      path.add(node.id);
      for (const id of node.needs) {
        const needed = byId.get(id);
        if (!needed) fail(node.id, `it requires "${id}", which is no node of this tree.`);
        else visit(needed, path);
      }
      path.delete(node.id);
      done.add(node.id);
    };
    tree.forEach((node) => visit(node, new Set()));
    for (const id of clanSkillIds(clan)) {
      if (!granted.has(id)) fail(id, "the clan has this skill but no node grants it.");
    }
    // An upgrade changes a skill this tree grants, by numbers the skill has, and every skill it leaves must still pass the skill table's checks.
    const upgrades = tree.filter((n): n is UpgradeNode => n.kind === "upgrade");
    for (const node of upgrades) {
      if (!granted.has(node.target)) fail(node.id, `it changes "${node.target}", which no skill node of this tree grants.`);
      const base = skills.find((s) => s.id === node.target) as unknown as Record<string, unknown>;
      for (const change of node.changes) {
        if (typeof base[change.field] !== "number") fail(node.id, `"${node.target}" has no number "${change.field}" to change.`);
        if (!Number.isFinite(change.add) || change.add === 0) fail(node.id, `its change to "${change.field}" must be a number other than 0.`);
      }
    }
    for (const id of granted) {
      const mine = upgrades.filter((n) => n.target === id);
      const base = skills.find((s) => s.id === id);
      if (!base) continue;
      // Each alone, then all together, so a bad number is found whichever way a whelp buys them.
      for (const [owner, changes] of [...mine.map((n) => [n.id, n.changes] as const), [id, mine.flatMap((n) => n.changes)] as const]) {
        try {
          validateSkills([upgradedSkill(base, changes)]);
        } catch (e) {
          fail(owner, `${(e as Error).message.replace(/ in config\/skills\.ts/, "")} (as upgraded).`);
        }
      }
    }
    const first = clanSkillIds(clan)[0];
    if (first !== undefined && !isFree(byId.get(first)!)) fail(first, "the clan's first skill must be free and require nothing.");
  }
}
