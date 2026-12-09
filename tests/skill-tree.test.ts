// Skill tree 02: the shipped trees, what a whelp has unlocked and can buy, equipping, the table's checks and the tab's layout. Run with `npm test`.
import { CLANS } from "../src/config/clans";
import { SKILL_TREES, TreeNode } from "../src/config/skill-trees";
import { createPartyMember, equipSkill } from "../src/state/party";
import { nodeState, nodeStatusText, skillBalance, treeFor, unlockNode, validateSkillTrees } from "../src/state/skillTree";
import { treeLayout } from "../src/state/skillTreeLayout";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

check("the shipped trees pass their checks", (() => { try { validateSkillTrees(); return true; } catch (e) { console.log((e as Error).message); return false; } })());
check("every shipped node says what it does", Object.values(SKILL_TREES).every((t) => t.every((n) => n.does.length > 0)));
check("every shipped clan has a tree", CLANS.every((c) => SKILL_TREES[c.id] !== undefined));

const goals = ["brute-den:defeat-the-boss", "training-ground:defeat-all-monsters", "mossy-yard:defeat-all-monsters"];
{
  const m = createPartyMember("keyboard", 0, "mystic");
  const tree = treeFor(CLANS.find((c) => c.id === "mystic")!);
  const [nova, heal, haste] = tree;
  check("REQ-TREE-5: only the start is unlocked at first", [nova, heal, haste].map((n) => nodeState(m, n, tree)).join() === "unlocked,available,locked");
  check("a node with no points to pay for it is not bought", !unlockNode(m, "heal") && m.unlocked.length === 0);
  check("the text says it cannot be paid for", nodeStatusText(m, heal, tree, m.skill, String) === "Costs 1 SP: not enough");
  m.earnedGoals.push(...goals);
  check("a locked node is not bought, whatever the points", !unlockNode(m, "haste") && skillBalance(m) === 3);
  check("a locked node's text names what it needs", nodeStatusText(m, haste, tree, m.skill, String) === "Locked (2 SP): needs heal");
  check("an available node is bought for its cost", unlockNode(m, "heal") && skillBalance(m) === 2 && nodeState(m, haste, tree) === "available");
  check("it is not bought twice, and the start is not bought", !unlockNode(m, "heal") && !unlockNode(m, "arcane-nova") && skillBalance(m) === 2);
  check("an unlocked skill can be equipped and a locked one cannot", !equipSkill(m, "haste") && equipSkill(m, "heal") && m.skill === "heal");
  check("the next node is bought with the rest", unlockNode(m, "haste") && skillBalance(m) === 0);
  check("a balance is never below zero", skillBalance({ ...m, earnedGoals: [] }) === 0);
}
{
  const other = { ...CLANS[0], id: "new-clan", skills: ["lightning", "heal"] };
  check("REQ-TREE-10: a clan with no tree has every skill free, in one row", treeFor(other).map((n) => `${n.id},${n.cost},${n.row},${n.col}`).join(";") === "lightning,0,1,1;heal,0,1,2");
}

// REQ-TREE-4: each fault is refused naming the clan and the node.
const cursed = SKILL_TREES.cursed;
const bad = (name: string, tree: readonly TreeNode[], node: string): void => {
  let message = "";
  try {
    validateSkillTrees({ cursed: tree });
  } catch (e) {
    message = (e as Error).message;
  }
  check(`refused: ${name}`, message.includes("cursed") && message.includes(`"${node}"`), message || "no error");
};
const change = (patch: Partial<TreeNode>): TreeNode[] => [cursed[0], { ...cursed[1], ...patch }];
bad("an unknown skill", change({ id: "nope", skill: "nope" }), "nope");
bad("another clan's skill", change({ id: "heal", skill: "heal" }), "heal");
bad("a requirement that names no node", change({ needs: ["nope"] }), "raise-dead");
bad("a requirement named twice", change({ needs: ["fireball", "fireball"] }), "raise-dead");
bad("a cycle", change({ needs: ["raise-dead"] }), "raise-dead");
bad("a paid node nothing leads to", change({ needs: [] }), "raise-dead");
bad("a negative cost", change({ cost: -1 }), "raise-dead");
bad("two nodes in one cell", change({ row: 1 }), "raise-dead");
bad("a skill with no node", [cursed[0]], "raise-dead");
bad("a first skill that is not free", [{ ...cursed[0], cost: 1, needs: ["raise-dead"] }, { ...cursed[1], cost: 0, needs: [] }], "fireball");

{
  const tree = SKILL_TREES.mystic;
  const l = treeLayout(tree, 600, 20);
  check("the layout stacks the rows without overlap", l.rects.length === 3 && l.rects[1].y >= l.rects[0].y + l.rects[0].height && l.height === l.rects[2].y + l.rects[2].height);
  check("a single column is centred", Math.abs(l.rects[0].x + l.rects[0].width / 2 - 300) <= 1);
  const wide = treeLayout([{ ...tree[0], col: 1 }, { ...tree[1], col: 3 }], 200, 20);
  check("a wide tree is fitted to the width", wide.width <= 200 && wide.rects[1].x + wide.rects[1].width <= 200);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All skill tree checks passed");
