// Checks for shields, armour and resistances (Status effects 03): the items and their checks, equipping, resistance sums and
// the cap, each effect kind's scaling, enemy armour and its checks, and the text lines. Run with `npm test`. Pure state only.
import { freeze, lightning, poison } from "../src/config/effects";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { ItemDef, itemDef, ITEMS } from "../src/config/items";
import { armourDefence, armourLines, resistances, scaleEffect, validateArmourItem, wornItems } from "../src/state/armour";
import { bestiaryLines, enemyArmour, findEnemyType, validateEnemyTypes } from "../src/state/enemy-types";
import { addItem, createInventory, createStartingInventory, equipFromBag, equippedWeapon, validateItems } from "../src/state/inventory";
import { itemGearLines, whelpTotals } from "../src/state/totals";
import { createWhelpStats } from "../src/state/whelpStats";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function throwsWith(fn: () => void, text: string): boolean {
  try {
    fn();
    return false;
  } catch (e) {
    return (e as Error).message.includes(text);
  }
}

const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const cellOf = (inv: ReturnType<typeof createInventory>, id: string): number => inv.bag.findIndex((s) => s?.item.id === id);

// REQ-120: the items exist and pass their checks; a bad resistance or Defence fails and names the item.
{
  check("the item tables pass", !throwsWith(() => validateItems(), ""));
  for (const id of ["wooden-shield", "frost-shield", "leather-cap", "leather-vest", "leather-leggings", "leather-boots"]) {
    check(`${id} exists`, ITEMS.some((i) => i.id === id));
  }
  const bad = (over: Partial<ItemDef>): ItemDef => ({ ...itemDef("frost-shield"), ...over });
  check("a resistance above 1 fails", throwsWith(() => validateArmourItem(bad({ resist: { freeze: 1.5 } })), "Frost shield"));
  check("a negative resistance fails", throwsWith(() => validateArmourItem(bad({ resist: { poison: -0.1 } })), "from 0 to 1"));
  check("an unknown effect fails", throwsWith(() => validateArmourItem(bad({ resist: { acid: 0.5 } as never })), `"acid"`));
  check("a negative Defence fails", throwsWith(() => validateArmourItem(bad({ defenceBonus: -1 })), "Defence"));
}

// REQ-120, edge cases: a shield fills the off-hand beside a one-hand weapon; a two-hand weapon sends it back to the bag; a
// shield over a two-hand weapon takes it off and leaves bare hands.
{
  const inv = createStartingInventory();
  check("the whelp starts with the bow in both hands", inv.equipped.weapon?.id === "bow" && inv.equipped.offHand?.id === "bow");
  addItem(inv, itemDef("frost-shield"), 1);
  check("a shield over the bow takes the bow off, leaving bare hands", equipFromBag(inv, cellOf(inv, "frost-shield")) && inv.equipped.weapon === null && equippedWeapon(inv).id === "unarmed");
  equipFromBag(inv, cellOf(inv, "bow"));
  check("the bow goes back on and the shield returns to the bag", inv.equipped.weapon?.id === "bow" && cellOf(inv, "frost-shield") >= 0);
  equipFromBag(inv, cellOf(inv, "sword"));
  check("the sword goes in the weapon slot, the bow back to the bag", inv.equipped.weapon?.id === "sword" && cellOf(inv, "bow") >= 0);
  check("the sword leaves the off-hand empty", inv.equipped.offHand === null);
  check("the shield now equips into the off-hand", equipFromBag(inv, cellOf(inv, "frost-shield")) && inv.equipped.offHand?.id === "frost-shield");
  check("the sword is still the weapon", equippedWeapon(inv).id === "sword");
  equipFromBag(inv, cellOf(inv, "bow"));
  check("equipping the bow sends the shield back to the bag", inv.equipped.offHand?.id === "bow" && cellOf(inv, "frost-shield") >= 0);
  addItem(inv, itemDef("leather-vest"), 1);
  addItem(inv, itemDef("leather-boots"), 1);
  equipFromBag(inv, cellOf(inv, "leather-vest"));
  equipFromBag(inv, cellOf(inv, "leather-boots"));
  check("armour fills its own slots", inv.equipped.chest?.id === "leather-vest" && inv.equipped.feet?.id === "leather-boots");
  check("a two-hand weapon counts once among worn items", wornItems(inv).filter((i) => i.id === "bow").length === 1);
}

// Edge case: with the sword and a shield on and the bag full, equipping a two-hand weapon would take two items off with
// room for one, so it is refused and nothing changes.
{
  const inv = createInventory();
  inv.equipped.weapon = itemDef("sword");
  inv.equipped.offHand = itemDef("frost-shield");
  addItem(inv, itemDef("bow"), 1);
  while (addItem(inv, itemDef("whelp-scale"), 100) === 0) {
    // Fill every other cell.
  }
  const bowCell = cellOf(inv, "bow");
  check("a full bag refuses an equip that frees one cell for two items", !equipFromBag(inv, bowCell));
  check("and nothing changes", inv.equipped.weapon?.id === "sword" && inv.equipped.offHand?.id === "frost-shield" && cellOf(inv, "bow") === bowCell);
}

// Float sums: 0.1 + 0.2 poison resist is 30%, so a tick of 10 becomes 7, not 6.
{
  const a: ItemDef = { id: "a", name: "A", type: "head-armour", price: 0, resist: { poison: 0.1 } };
  const b: ItemDef = { id: "b", name: "B", type: "chest-armour", price: 0, resist: { poison: 0.2 } };
  const p = scaleEffect(poison(1, { ticks: [10] }), resistances([a, b]).poison);
  check("30% off a tick of 10 leaves 7", p?.kind === "poison" && p.ticks.join() === "7", p?.kind === "poison" ? p.ticks.join() : "");
}

// REQ-121: resistances add up across worn items, capped at 1; Defence bonuses add up.
{
  const shield = itemDef("frost-shield");
  const half: ItemDef = { id: "x", name: "X", type: "chest-armour", price: 0, resist: { freeze: 0.5, poison: 0.2 } };
  const r = resistances([shield, half]);
  check("two 50% freeze pieces sum to 100%", r.freeze === 1);
  check("the sum is capped at 100%", resistances([shield, half, { ...half, id: "y" }]).freeze === 1);
  check("other kinds add separately", close(r.poison, 0.2) && r.lightning === 0);
  check("nothing worn resists nothing", Object.values(resistances([])).every((v) => v === 0));
  check("Defence bonuses add up", armourDefence([shield, itemDef("leather-vest")]) === 3);

  const stats = createWhelpStats();
  const inv = createInventory();
  inv.equipped.weapon = itemDef("sword");
  inv.equipped.offHand = shield;
  inv.equipped.chest = itemDef("leather-vest");
  const t = whelpTotals(stats, inv);
  check("the Defence total adds the armour", t.defence === stats.defence + 3 && t.defenceBonus === 3, `${t.defence}`);
  check("the totals carry the resistances", t.resist.freeze === 0.5 && close(t.resist.poison, 0.1));
}

// REQ-121: resistance cuts each kind's strength and duration; at 100% nothing lands.
{
  const f = scaleEffect(freeze(1), 0.5);
  check("50% freeze resist: a 25% slow for 2.5 s", f?.kind === "freeze" && close(f.slow, 0.25) && close(f.durationSec, 2.5));
  check("100% freeze resist: freeze doesn't land", scaleEffect(freeze(1), 1) === null);
  const p = scaleEffect(poison(1), 0.5);
  check("50% poison resist: ticks 5, 2, 1 become 2, 1 (the 0 is skipped)", p?.kind === "poison" && p.ticks.join() === "2,1", p?.kind === "poison" ? p.ticks.join() : "");
  check("poison whose ticks all round to 0 doesn't land", scaleEffect(poison(1, { ticks: [1, 1] }), 0.5) === null);
  const l = scaleEffect(lightning(1), 0.5);
  check(
    "50% lightning resist: 0.5 s stalls for 7.5 s, still every 5 s",
    l?.kind === "lightning" && close(l.stallSec, 0.5) && close(l.durationSec, 7.5) && l.everySec === 5,
  );
  check("a stall cut below one frame is skipped", scaleEffect(lightning(1), 0.995) === null);
  check("no resistance changes nothing", scaleEffect(freeze(1), 0)?.kind === "freeze" && close((scaleEffect(freeze(1), 0) as { slow: number }).slow, 0.5));
  check("the chance is not cut", scaleEffect(freeze(0.3), 0.5)?.chance === 0.3);
}

// REQ-122: enemy armour is checked at startup and named in the Bestiary.
{
  check("the shipped enemy table passes", !throwsWith(() => validateEnemyTypes(), ""));
  const brute = findEnemyType("brute");
  check("the brute wears the leather vest", enemyArmour(brute).map((i) => i.id).join() === "leather-vest");
  check("so whelp hits on it lose 2 to Defence", armourDefence(enemyArmour(brute)) === 2);
  const wearing = (armour: string[]) => [{ ...ENEMY_TYPES[0], armour }];
  check("two chest pieces fail and name the type", throwsWith(() => validateEnemyTypes(wearing(["leather-vest", "leather-vest"])), `Enemy type "blob"`));
  check("an unknown item fails", throwsWith(() => validateEnemyTypes(wearing(["plate"])), "not an item"));
  check("a weapon is not armour", throwsWith(() => validateEnemyTypes(wearing(["sword"])), "not a shield or armour"));
  const lines = bestiaryLines(ENEMY_TYPES, new Set(ENEMY_TYPES.map((t) => t.id)));
  check("the Bestiary lists the brute's vest", lines.some((l) => l.trim().startsWith("Armour") && l.endsWith("Leather vest")));
  check("an unarmoured type reads None", lines.some((l) => l.trim().startsWith("Armour") && l.endsWith("None")));
}

// REQ-123: an armour item's detail lists its Defence and resistances.
{
  check("the Frost shield's detail", itemGearLines(itemDef("frost-shield")).join("|") === "Defence +1|Freeze resist 50%", itemGearLines(itemDef("frost-shield")).join("|"));
  check("the Leather cap's detail", armourLines(itemDef("leather-cap")).join("|") === "Defence +1");
  check("a material still has no detail", itemGearLines(itemDef("whelp-scale")).length === 0);
}

console.log(failures === 0 ? "All armour checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
