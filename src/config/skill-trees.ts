// The skill tree of each clan (Skill tree 02, REQ-TREE-4). No Phaser import, so state code can read it too. Checked at startup
// by validateSkillTrees() in state/skillTree.ts. A clan with no entry gets a tree made from its skill list, all unlocked.
// Costs are placeholders, to be tuned in playtesting. Upgrade and passive nodes come in slices 03 and 04.

export interface TreeNode {
  // Unique in its tree, and what a save holds once bought. A skill node's id is its skill's id.
  id: string;
  kind: "skill";
  // The skill the node grants, from the clan's own list (config/clans.ts).
  skill: string;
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

const skill = (id: string, cost: number, needs: readonly string[], row: number, col: number, does: string): TreeNode => ({ id, kind: "skill", skill: id, cost, needs, row, col, does });

export const SKILL_TREES: Readonly<Record<string, readonly TreeNode[]>> = {
  shadow: [skill("lightning", 0, [], 1, 2, "A bolt down a line that stalls what it strikes.")],
  drone: [skill("power-swipe", 0, [], 1, 2, "A wide, hard swipe in front of you.")],
  cursed: [skill("fireball", 0, [], 1, 2, "A ball of fire that bursts where it lands."), skill("raise-dead", 1, ["fireball"], 2, 2, "Raise fallen creatures to fight for you.")],
  mystic: [skill("arcane-nova", 0, [], 1, 2, "A burst that hurts every creature around you."), skill("heal", 1, ["arcane-nova"], 2, 2, "Heal the whelps in a ring ahead, you included."), skill("haste", 2, ["heal"], 3, 2, "Speed up the whelps in a ring ahead, you included.")],
  summoner: [skill("summon", 0, [], 1, 2, "Call slimes to fight beside you.")],
};
