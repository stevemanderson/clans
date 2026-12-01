// Checks for the whelp's Attack and Range totals and the bag submenu's gear lines (PRD 17, REQ-66, REQ-70, REQ-71, REQ-73).
// REQ-72 (the Stats tab holds its weapon totals until the menu closes) is menu behaviour, so it is not checked here.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { WHELP_BASE_RANGE, WHELP_START_STATS, WHELP_STAT_PER_POINT } from "../src/config/stats";
import { itemDef } from "../src/config/items";
import { findWeapon } from "../src/state/weapons";
import { addItem, createInventory, createStartingInventory, equipFromBag } from "../src/state/inventory";
import { itemGearLines, whelpTotals } from "../src/state/totals";
import { createWhelpStats, spendPoint } from "../src/state/whelpStats";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The bag cell holding the item with this id, or -1.
function cellOf(inv: ReturnType<typeof createStartingInventory>, id: string): number {
  return inv.bag.findIndex((s) => s !== null && s.item.id === id);
}

// REQ-73: a new game starts with the bow equipped, so Attack 5 (+3) and Range 10 (+10).
{
  const stats = createWhelpStats();
  const inv = createStartingInventory();
  const t = whelpTotals(stats, inv);
  check("REQ-73: the starting Attack total is base 2 plus the bow's 3", t.attack === 5 && t.attackBonus === 3, `Attack ${t.attack} (+${t.attackBonus})`);
  check("REQ-73: the starting Range total is the bow's 10", t.range === 10 && t.rangeBonus === 10, `Range ${t.range} (+${t.rangeBonus})`);
}

// REQ-66: the Range base is 0, and the Range total is the equipped weapon's Range.
{
  check("REQ-66: the whelp's base Range is 0", WHELP_BASE_RANGE === 0);
  const stats = createWhelpStats();
  const inv = createInventory();
  addItem(inv, itemDef("sword"), 1);
  equipFromBag(inv, cellOf(inv, "sword"));
  const t = whelpTotals(stats, inv);
  check("REQ-66: equipping the sword gives Range 2", t.range === 2, `Range ${t.range}`);
  check("REQ-66: equipping the sword gives Attack base plus 5", t.attack === WHELP_START_STATS.attack + 5, `Attack ${t.attack}`);
}

// REQ-66, REQ-70: Attack is the base plus the gear bonus, and a spent point adds to the base only.
{
  const stats = createWhelpStats();
  const inv = createStartingInventory();
  stats.unspentPoints = 1;
  spendPoint(stats, "attack");
  const t = whelpTotals(stats, inv);
  check("REQ-70: one Attack point with the bow shows 6 (+3)", t.attack === 6 && t.attackBonus === 3, `Attack ${t.attack} (+${t.attackBonus})`);
  check("REQ-70: the point raises the base by its per-point increase", stats.attack === WHELP_START_STATS.attack + WHELP_STAT_PER_POINT.attack);
}

// REQ-65, REQ-67: equipping the two-handed pike puts it in both hands and gives its totals.
{
  const stats = createWhelpStats();
  const inv = createStartingInventory();
  addItem(inv, itemDef("pike"), 1);
  equipFromBag(inv, cellOf(inv, "pike"));
  const t = whelpTotals(stats, inv);
  check("REQ-65: the pike is two-handed and fills the weapon slot", inv.equipped.weapon?.id === "pike" && inv.equipped.offHand?.id === "pike");
  check("REQ-67: equipping the pike gives Attack 4 and Range 6", t.attack === WHELP_START_STATS.attack + 4 && t.range === 6, `Attack ${t.attack}, Range ${t.range}`);
}

// REQ-71: the submenu lists the item's Attack and Range.
{
  check("REQ-71: the sword's gear lines are Attack +5, Range 2 and its effect", itemGearLines(itemDef("sword")).join("|") === "Attack +5|Range 2|Poison 100%", itemGearLines(itemDef("sword")).join("|"));
  check("REQ-71: a material has no gear lines", itemGearLines(itemDef("whelp-scale")).length === 0);
}

console.log(failures === 0 ? "All totals checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
