// Skill tree 02: the shipped trees, what a whelp has unlocked and can buy, equipping, the table's checks and the tab's layout. Run with `npm test`.
import { CLANS } from "../src/config/clans";
import { characterRecord, fromWhelpState, validateCharacter } from "../src/state/save";
import { PassiveNode, SKILL_TREES, SkillNode, TreeNode, UpgradeNode } from "../src/config/skill-trees";
import { largestMaxHpBonus, passivesOf, refreshPassives, statBonuses, whelpClan } from "../src/state/passives";
import { clanAttackBonus, clanHitEffects, clanMinionLife, clanSkillDef } from "../src/state/clans";
import { WEAPONS } from "../src/config/weapons";
import { whelpTotals } from "../src/state/totals";
import { createInventory } from "../src/state/inventory";
import { maxHpTotal, moveSpeedPx } from "../src/state/whelpStats";
import { createPartyMember, equipSkill } from "../src/state/party";
import { SKILLS } from "../src/config/skills";
import { nodeName, nodeState, nodeStatusText, skillBalance, skillDefFor, treeFor, unlockNode, upgradedSkill, validateSkillTrees } from "../src/state/skillTree";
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
const change = (patch: Partial<SkillNode>): TreeNode[] => [cursed[0], { ...(cursed[1] as SkillNode), ...patch }];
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

// REQ-TREE-6, REQ-TREE-9: upgrades.
const horde = SKILL_TREES.cursed.find((n) => n.id === "horde") as UpgradeNode;
const upgrade = (patch: Partial<UpgradeNode>): TreeNode[] => [cursed[0], cursed[1], { ...horde, ...patch }];
{
  const base = SKILLS.find((s) => s.id === "raise-dead") as any;
  const m = createPartyMember("keyboard", 0, "cursed");
  check("a skill with nothing unlocked is a copy of the table's entry", skillDefFor(m, "raise-dead") !== base && JSON.stringify(skillDefFor(m, "raise-dead")) === JSON.stringify(base));
  m.earnedGoals.push(...goals, "blob-swarm:defeat-all-monsters", "twin-brutes:defeat-all-monsters");
  unlockNode(m, "raise-dead");
  check("an upgrade is in force only once it is unlocked", (skillDefFor(m, "raise-dead") as any).minionLimit === 3);
  check("an upgrade is bought like a skill, for its cost", unlockNode(m, "horde") && skillBalance(m) === 1);
  const up = skillDefFor(m, "raise-dead") as any;
  check("it adds to every number it names", up.minionLimit === 4 && up.maxRaised === 4 && up.id === "raise-dead");
  check("the table is left as it was", base.minionLimit === 3 && base.maxRaised === 3);
  check("an upgrade changes only its own skill", JSON.stringify(skillDefFor(m, "fireball")) === JSON.stringify(SKILLS.find((s) => s.id === "fireball")));
  check("it counts while another skill is carried", m.skill === "fireball" && (skillDefFor(m, "raise-dead") as any).minionLimit === 4);
  check("a negative amount shortens", (upgradedSkill(SKILLS.find((s) => s.id === "power-swipe")!, [{ field: "cooldownSec", add: -1 }]) as any).cooldownSec === 3);
  const tree = treeFor(CLANS.find((c) => c.id === "cursed")!);
  check("an upgrade shows its own name, a skill its skill's", nodeName(horde) === "Horde" && nodeName(tree[1]) === "Raise Dead");
  check("an unlocked upgrade says so, and is not equipped", nodeStatusText(m, horde, tree, "fireball", String) === "Unlocked" && !equipSkill(m, "horde"));
}
bad("an upgrade of a skill no node grants", upgrade({ target: "heal" }), "horde");
bad("an upgrade of a number the skill lacks", upgrade({ changes: [{ field: "nope", add: 1 }] }), "horde");
bad("an upgrade of a number that is not one", upgrade({ changes: [{ field: "kind", add: 1 }] }), "horde");
bad("an upgrade that changes nothing", upgrade({ changes: [{ field: "minionLimit", add: 0 }] }), "horde");
bad("an upgrade with no changes", upgrade({ changes: [] }), "horde");
bad("an upgrade that needs nothing", upgrade({ needs: [] }), "horde");
bad("an upgrade with no name", upgrade({ name: " " }), "horde");
bad("an upgrade that leaves the skill invalid", upgrade({ changes: [{ field: "minionLimit", add: -3 }] }), "horde");
bad("upgrades that together leave it invalid", [cursed[0], cursed[1], { ...horde, changes: [{ field: "hpFraction", add: 0.3 }] }, { ...horde, id: "horde-2", row: 4, needs: ["horde"], changes: [{ field: "hpFraction", add: 0.3 }] }], "raise-dead");
bad("an unknown node kind", [cursed[0], { ...cursed[1], kind: "magic" } as unknown as TreeNode], "raise-dead");

{
  const tree = SKILL_TREES.mystic.filter((n) => n.kind === "skill");
  const l = treeLayout(tree, 600, 20);
  check("the layout stacks the rows without overlap", l.rects.length === 3 && l.rects[1].y >= l.rects[0].y + l.rects[0].height && l.height === l.rects[2].y + l.rects[2].height);
  check("a single column is centred", Math.abs(l.rects[0].x + l.rects[0].width / 2 - 300) <= 1);
  const wide = treeLayout([{ ...tree[0], col: 1 }, { ...tree[1], col: 3 }], 200, 20);
  check("a wide tree is fitted to the width", wide.width <= 200 && wide.rects[1].x + wide.rects[1].width <= 200);
}
// REQ-TREE-6: passives.
{
  const m = createPartyMember("keyboard", 0, "shadow");
  const venom = SKILL_TREES.shadow.find((n) => n.id === "venom") as PassiveNode;
  check("a passive is not in force until it is unlocked", passivesOf(m).length === 0 && whelpClan(m).attributes.length === 1);
  m.unlocked.push("lightning", "venom", "fleet");
  check("an unlocked passive is listed", passivesOf(m).map((n) => n.id).join() === "venom,fleet");
  const clan = whelpClan(m);
  const hit = clanHitEffects(clan);
  check("the same kind adds: 25% poison and +10% is one 35% roll", hit.length === 1 && Math.abs(hit[0].chance - 0.35) < 1e-9);
  check("the table's clan is left as it was", (CLANS.find((c) => c.id === "shadow")!.attributes[0] as any).effect.chance === 0.25 && venom.kind === "passive");
  check("a stat bonus is summed per stat", statBonuses(m).speed === 1 && statBonuses(m).maxHp === undefined);
  check("a stat bonus is not a clan attribute", clan.attributes.length === 1);
  check("refreshing sets the bonus and reports the Max HP gained", refreshPassives(m) === 0 && m.stats.bonus?.speed === 1);
  const speed = moveSpeedPx(m.stats);
  m.stats.bonus = {};
  check("Speed counts the bonus", speed > moveSpeedPx(m.stats));
}
{
  const m = createPartyMember("keyboard", 0, "summoner");
  m.unlocked.push("summon", "lasting-bond", "tough-hide");
  check("minion life adds: the clan's 50% and the passive's 25% is 75%", clanMinionLife(whelpClan(m), 20) === 35 && clanMinionLife(CLANS.find((c) => c.id === "summoner")!, 20) === 30);
  const before = m.stats.hp;
  const gained = refreshPassives(m);
  check("Max HP gained is reported and counts in the total", gained === 5 && maxHpTotal(m.stats) === maxHpTotal({ ...m.stats, bonus: {} }) + 5 && m.stats.hp === before);
  check("the totals include it", whelpTotals(m.stats, createInventory()).maxHp === maxHpTotal(m.stats));
  check("the largest Max HP bonus is the most a tree gives", largestMaxHpBonus() >= 5 && largestMaxHpBonus({}) === 0);
}
{
  const m = createPartyMember("keyboard", 0, "drone");
  m.unlocked.push("thick-scales", "weapon-master");
  const sword = WEAPONS.find((w) => w.id === "sword")!;
  check("weapon bonuses add: +50% and +25% on a sword is +75%", clanAttackBonus(whelpClan(m), sword) === Math.floor(sword.attackBonus * 1.75));
  refreshPassives(m);
  check("Defence counts the bonus", whelpTotals(m.stats, createInventory(), whelpClan(m)).defence === whelpTotals({ ...m.stats, bonus: {} }, createInventory(), whelpClan(m)).defence + 2);
}
{
  const m = createPartyMember("keyboard", 0, "mystic");
  m.unlocked.push("wide-nova", "focus");
  const def = { cooldownSec: 10 };
  check("cooldown shares add: 25% and 10% is 35%", Math.abs(clanSkillDef(whelpClan(m), def).cooldownSec - 6.5) < 1e-9);
  const other = createPartyMember("keyboard", 0, "cursed");
  check("a clan without the kind gains it", whelpClan(other).attributes.length === 0 && whelpClan({ ...other, unlocked: ["restless-dead"] }).attributes.length === 1);
}
{
  const tree = SKILL_TREES.cursed;
  const restless = tree.find((n) => n.id === "restless-dead") as PassiveNode;
  const m = createPartyMember("keyboard", 0, "cursed");
  check("a passive shows its name and says Unlocked", nodeName(restless) === "Restless Dead" && (m.unlocked.push("raise-dead", "restless-dead"), nodeStatusText(m, restless, tree, "fireball", String) === "Unlocked"));
}
{
  const m = createPartyMember("keyboard", 0, "mystic");
  m.unlocked.push("vigour");
  refreshPassives(m);
  m.stats.hp = maxHpTotal(m.stats);
  const rec = characterRecord("c-1", "Test", m);
  check("passive bonuses are not saved", !("bonus" in rec.stats));
  const v = validateCharacter(JSON.parse(JSON.stringify(rec)));
  const back = v.ok ? fromWhelpState(v.record, v.record.clan) : null;
  check("a whelp at full HP with a Max HP passive loads at full HP", back !== null && back.stats.hp === m.stats.hp && maxHpTotal(back.stats) === m.stats.hp);
}
const passiveBad = (name: string, patch: Partial<PassiveNode>, node = "restless-dead"): void => {
  const tree = SKILL_TREES.cursed.map((n) => (n.id === node ? ({ ...n, ...patch } as TreeNode) : n));
  let message = "";
  try {
    validateSkillTrees({ cursed: tree });
  } catch (e) {
    message = (e as Error).message;
  }
  check(`refused: ${name}`, message.includes("cursed") && message.includes(`"${node}"`), message || "no error");
};
passiveBad("a passive with no name", { name: "" });
passiveBad("a passive that needs nothing", { needs: [] });
passiveBad("a stat bonus to no stat", { effect: { kind: "stat-bonus", stat: "luck" as never, add: 1 } });
passiveBad("a stat bonus of nothing", { effect: { kind: "stat-bonus", stat: "maxHp", add: 0 } });
passiveBad("a passive of unknown kind", { effect: { kind: "magic" } as never });
passiveBad("a minion life share of zero", { effect: { kind: "minion-life", increase: 0 } });
passiveBad("a weapon bonus for no weapon", { effect: { kind: "weapon-bonus", weapons: ["nope"], multiplier: 1.2 } });

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All skill tree checks passed");
