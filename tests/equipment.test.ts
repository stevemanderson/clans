// Checks for equipment (PRD 16): the starting loadout, equipping and swapping, two-handed weapons, the slot list,
// the startup checks, and the cursor rule for moving over the bag and the slots.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { BAG_CELLS, BAG_COLS, ITEM_TYPES, ITEMS, ItemDef, ItemTypeDef, itemDef } from "../src/config/items";
import { EQUIPMENT_SLOTS } from "../src/config/equipment";
import { WEAPONS } from "../src/config/weapons";
import {
  addItem,
  createInventory,
  createStartingInventory,
  equipFromBag,
  equippedWeapon,
  unequipSlot,
  validateItems,
} from "../src/state/inventory";
import { whelpTotals } from "../src/state/totals";
import { createWhelpStats } from "../src/state/whelpStats";
import { nearestInDirection, Point } from "../src/state/menu";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The error message from a call that should throw, or "" when it does not throw.
function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

const SWORD = itemDef("sword");
const BOW = itemDef("bow");
const SCALE = itemDef("whelp-scale");

// The cell index holding an item, or -1.
function cellOf(inv: ReturnType<typeof createInventory>, id: string): number {
  return inv.bag.findIndex((s) => s?.item.id === id);
}

// REQ-57: the slot list holds head, weapon, off-hand, chest, legs and feet, and the weapon and off-hand share the hands row.
{
  const ids = EQUIPMENT_SLOTS.map((s) => s.id);
  check("REQ-57: the six slots are in the list", ids.join(",") === "head,weapon,offHand,chest,legs,feet", ids.join(","));
  const hands = EQUIPMENT_SLOTS.filter((s) => s.id === "weapon" || s.id === "offHand");
  check("REQ-57: weapon and off-hand share one row", hands.length === 2 && hands[0].row === hands[1].row);
}

// REQ-61: the whelp starts with the bow in both hands and the sword in the bag, and no claw or spit anywhere.
{
  const inv = createStartingInventory();
  check("REQ-61: the bow is in the weapon slot", inv.equipped.weapon?.id === "bow");
  check("REQ-61: the bow is in the off-hand too", inv.equipped.offHand?.id === "bow");
  check("REQ-61: the sword is in the bag", cellOf(inv, "sword") >= 0);
  check("REQ-61: the other slots are empty", ["head", "chest", "legs", "feet"].every((s) => inv.equipped[s] === null));
  check("REQ-61: the starting bag holds one item", inv.bag.filter((c) => c !== null).length === 1);
  check("REQ-62: the starting weapon is the bow", equippedWeapon(inv).id === "bow");
}

// REQ-59: equipping the sword over the bow sends the bow back to the cell the sword left.
{
  const inv = createStartingInventory();
  const cell = cellOf(inv, "sword");
  check("REQ-59: equipping the sword works", equipFromBag(inv, cell) === true);
  check("REQ-59: the sword is in the weapon slot", inv.equipped.weapon?.id === "sword");
  check("REQ-59: the bow left both hands", inv.equipped.offHand === null);
  check("REQ-59: the bow is back in the bag, in the sword's cell", inv.bag[cell]?.item.id === "bow");
  check("REQ-62: the weapon is now the sword", equippedWeapon(inv).id === "sword");
}

// REQ-59: equipping the bow again fills both hands, and the sword returns to the bow's cell.
{
  const inv = createStartingInventory();
  const swordCell = cellOf(inv, "sword");
  equipFromBag(inv, swordCell);
  const bowCell = cellOf(inv, "bow");
  check("REQ-59: the bow is in the bag before re-equipping", bowCell === swordCell);
  equipFromBag(inv, bowCell);
  check("REQ-59: the bow fills the weapon slot again", inv.equipped.weapon?.id === "bow");
  check("REQ-59: the bow fills the off-hand too", inv.equipped.offHand?.id === "bow");
  check("REQ-59: the sword returns to the bag, in the bow's cell", inv.bag[bowCell]?.item.id === "sword");
}

// REQ-59: a two-handed weapon displaces a one-handed weapon in the weapon slot to the bag, in the cell the new one left.
{
  const inv = createInventory();
  addItem(inv, SWORD, 1);
  equipFromBag(inv, 0);
  addItem(inv, BOW, 1);
  const bowCell = cellOf(inv, "bow");
  equipFromBag(inv, bowCell);
  check("REQ-59: the bow displaces the sword", inv.equipped.weapon?.id === "bow" && inv.equipped.offHand?.id === "bow");
  check("REQ-59: the sword is in the bow's old cell", inv.bag[bowCell]?.item.id === "sword");
}

// REQ-58: an empty cell and a material cannot be equipped, and change nothing.
{
  const inv = createStartingInventory();
  const before = JSON.stringify(inv);
  check("REQ-58: an empty cell equips nothing", equipFromBag(inv, BAG_CELLS - 1) === false && JSON.stringify(inv) === before);
  addItem(inv, SCALE, 1);
  const scaleCell = cellOf(inv, "whelp-scale");
  check("REQ-56: a material cannot be equipped", equipFromBag(inv, scaleCell) === false);
  check("REQ-56: a material has no slots", ITEMS.length > 0 && !(ITEM_TYPES.find((t) => t.id === SCALE.type)?.slots.length));
}

// REQ-59: a stack of scale in the bag is not touched by an equip elsewhere.
{
  const inv = createStartingInventory();
  addItem(inv, SCALE, 3);
  const swordCell = cellOf(inv, "sword");
  equipFromBag(inv, swordCell);
  check("an equip leaves a stack of scale alone", inv.bag.some((c) => c?.item.id === "whelp-scale" && c.count === 3));
}

// Startup checks: the shipped tables pass, and each bad entry fails with a message that names it (REQ-56, REQ-57, REQ-63).
{
  check("the shipped item tables pass validation", errorOf(() => validateItems()) === "", errorOf(() => validateItems()));

  const badType: ItemTypeDef = { id: "odd", slots: ["nowhere"], stackMax: 1, options: [] };
  check(
    "an item type with an unknown slot fails at startup",
    errorOf(() => validateItems([...ITEM_TYPES, badType])).includes("nowhere"),
  );

  const stackingEquipable: ItemTypeDef = { id: "stacky", slots: ["weapon"], stackMax: 2, options: ["equip"] };
  check(
    "an equipable type that stacks fails at startup",
    errorOf(() => validateItems([...ITEM_TYPES, stackingEquipable])).includes("must not stack"),
  );

  const orphan: ItemDef = { id: "ghost", name: "Ghost", type: "no-such-type", price: 0 };
  check("an item with an unknown type fails at startup", errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, orphan])).includes("no-such-type"));

  const badWeapon: ItemDef = { id: "axe", name: "Axe", type: "one-hand-weapon", price: 0, weaponId: "axe" };
  check(
    "an item naming a missing weapon fails at startup",
    errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, badWeapon])).includes("axe"),
  );

  check(
    "a start item that cannot be equipped fails at startup",
    errorOf(() => validateItems(ITEM_TYPES, ITEMS, EQUIPMENT_SLOTS, WEAPONS, [], ["whelp-scale"])).includes("not equipable"),
  );

  check(
    "two start items in the same slot fail at startup",
    errorOf(() => validateItems(ITEM_TYPES, ITEMS, EQUIPMENT_SLOTS, WEAPONS, [], ["sword", "bow"])).includes("share"),
  );
}

// REQ-60: the cursor moves over the bag cells and into the slots, and stops at the edges (PRD 16, input).
{
  const grid: Point[] = [];
  for (let i = 0; i < BAG_CELLS; i++) {
    grid.push({ x: i % BAG_COLS, y: Math.floor(i / BAG_COLS) });
  }
  const slotPoints: Point[] = EQUIPMENT_SLOTS.map((s) => ({ x: 8 + s.col + s.span / 2, y: s.row }));
  const points = [...grid, ...slotPoints];
  const weaponIndex = BAG_CELLS + EQUIPMENT_SLOTS.findIndex((s) => s.id === "weapon");
  const offHandIndex = BAG_CELLS + EQUIPMENT_SLOTS.findIndex((s) => s.id === "offHand");
  const headIndex = BAG_CELLS + EQUIPMENT_SLOTS.findIndex((s) => s.id === "head");
  const chestIndex = BAG_CELLS + EQUIPMENT_SLOTS.findIndex((s) => s.id === "chest");
  const feetIndex = BAG_CELLS + EQUIPMENT_SLOTS.findIndex((s) => s.id === "feet");
  const right = { x: 1, y: 0 };
  const left = { x: -1, y: 0 };
  const up = { x: 0, y: -1 };
  const down = { x: 0, y: 1 };

  check("moving right in the bag steps one cell", nearestInDirection(0, points, right) === 1);
  // Bag cell 17 is column 5 of row 2, so the weapon slot (the hands sit at row 2, beside the preview) is straight across from it.
  check("moving right from the bag's third row reaches the weapon slot", nearestInDirection(17, points, right) === weaponIndex);
  check("moving left from the weapon slot returns to the bag's third row", nearestInDirection(weaponIndex, points, left) === 17);
  // Bag cell 5 is column 5 of row 0, so the head slot is the nearest slot to its right.
  check("moving right from the bag's top row reaches the head slot", nearestInDirection(5, points, right) === headIndex);
  check("moving right from the second hand reaches nothing further", nearestInDirection(offHandIndex, points, right) === offHandIndex);
  check("moving up from the weapon slot reaches the head", nearestInDirection(weaponIndex, points, up) === headIndex);
  check("moving down from the head reaches the chest, below the preview", nearestInDirection(headIndex, points, down) === chestIndex);
  check("moving right from the weapon reaches the off-hand across the preview", nearestInDirection(weaponIndex, points, right) === offHandIndex);
  check("moving up at the top edge stays put", nearestInDirection(0, points, up) === 0);
  check("moving left at the bag's left edge stays put", nearestInDirection(0, points, left) === 0);
  check("moving down at the bottom edge stays put", nearestInDirection(feetIndex, points, down) === feetIndex);
}
// Unequipping: a worn item goes back to the bag; a two-hand weapon leaves both hands; with no weapon the whelp is unarmed
// and the Attack total is the base Attack stat.
{
  const inv = createStartingInventory();
  check("unequip: the bow comes off", unequipSlot(inv, "weapon") && inv.equipped.weapon === null && inv.equipped.offHand === null);
  check("unequip: the bow is in the bag", inv.bag.some((c) => c?.item.id === "bow"));
  check("unequip: the weapon is now unarmed", equippedWeapon(inv).id === "unarmed");
  check("unequip: an empty slot changes nothing", !unequipSlot(inv, "weapon"));
  const stats = createWhelpStats();
  check("unequip: the Attack total is the base stat", whelpTotals(stats, inv).attack === stats.attack + whelpTotals(stats, inv).stage.attack);
  const full = createStartingInventory();
  while (addItem(full, itemDef("whelp-scale"), 100) === 0) {
    // Fill every cell.
  }
  check("unequip: a full bag refuses and keeps the bow on", !unequipSlot(full, "weapon") && full.equipped.weapon?.id === "bow");
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All equipment checks passed");
