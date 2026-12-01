// Inventory rules (PRD 09, PRD 16). Pure functions with no Phaser import, so they can be checked without a renderer.
// The bag is a grid of cells. A stackable item shares a cell up to its type's limit (REQ-55). Equipment is one item per slot (REQ-57).
import { validateArmourItem } from "./armour";
import { validatePrice } from "./prices";
import { BAG_CELLS, CHEST_CELLS, ITEM_TYPES, ITEMS, ItemDef, ItemTypeDef, itemDef } from "../config/items";
import { EQUIPMENT_SLOTS, START_BAG_ITEM_IDS, START_EQUIPPED_ITEM_IDS } from "../config/equipment";
import { WEAPONS, WeaponDef } from "../config/weapons";
import { findWeapon } from "./weapons";

// The items in one bag cell: `count` of `item`, up to the item type's limit.
export interface BagStack {
  item: ItemDef;
  count: number;
}

export interface Inventory {
  // One entry per bag cell, in row order. Null is an empty cell.
  bag: (BagStack | null)[];
  // The item in each equipment slot, by slot id. A two-handed item is in both of its slots.
  equipped: Record<string, ItemDef | null>;
}

export function createInventory(): Inventory {
  const equipped: Record<string, ItemDef | null> = {};
  for (const slot of EQUIPMENT_SLOTS) {
    equipped[slot.id] = null;
  }
  return { bag: Array.from({ length: BAG_CELLS }, () => null), equipped };
}

// A party member's chest (Academy and Trials 05, REQ-79): the same cell-grid shape as the bag, starting empty.
export function createChest(): (BagStack | null)[] {
  return Array.from({ length: CHEST_CELLS }, () => null);
}

// The type of an item. Throws when the item names a type that is not in the table, which validateItems rules out at startup.
export function itemTypeOf(item: ItemDef, types: readonly ItemTypeDef[] = ITEM_TYPES): ItemTypeDef {
  const type = types.find((t) => t.id === item.type);
  if (!type) {
    throw new Error(`Item ${item.name} has unknown type "${item.type}". Fix config/items.ts.`);
  }
  return type;
}

// An item with at least one slot can be equipped from the bag (REQ-56).
export function isEquipable(item: ItemDef): boolean {
  return itemTypeOf(item).slots.length > 0;
}

// Adds `count` of an item to a cell grid (the bag or a chest). Stacks with room fill first, in cell order, then
// empty cells take the rest (REQ-55, and reused by moveStack for REQ-79). Returns how many did not fit, so zero
// means all of them went in. A count below one adds nothing.
function addToGrid(grid: (BagStack | null)[], item: ItemDef, count: number): number {
  if (count < 1) {
    return 0;
  }
  const max = itemTypeOf(item).stackMax;
  let left = count;
  for (const stack of grid) {
    if (left === 0) {
      break;
    }
    if (stack && stack.item.id === item.id && stack.count < max) {
      const add = Math.min(max - stack.count, left);
      stack.count += add;
      left -= add;
    }
  }
  for (let i = 0; i < grid.length && left > 0; i++) {
    if (grid[i] === null) {
      const add = Math.min(max, left);
      grid[i] = { item, count: add };
      left -= add;
    }
  }
  return left;
}

// Adds `count` of an item to the bag (REQ-55). Returns how many did not fit, so zero means all of them went in.
export function addItem(inv: Inventory, item: ItemDef, count: number): number {
  return addToGrid(inv.bag, item, count);
}

// Adds `count` of an item to any cell grid, such as a chest (Academy and Trials 13, REQ-91), by the bag's rules.
// Returns how many did not fit.
export function addToCells(grid: (BagStack | null)[], item: ItemDef, count: number): number {
  return addToGrid(grid, item, count);
}

// Moves the whole stack in `from[cell]` to `to`, topping up matching stacks there first and then filling the
// first empty cell (REQ-79). Whatever doesn't fit stays in `from[cell]`. Returns false, and changes nothing,
// when the cell was empty or nothing fit in `to` (the chest page then shows "No room").
export function moveStack(from: (BagStack | null)[], cell: number, to: (BagStack | null)[]): boolean {
  const stack = from[cell];
  if (!stack) {
    return false;
  }
  const left = addToGrid(to, stack.item, stack.count);
  if (left === stack.count) {
    return false;
  }
  from[cell] = left > 0 ? { item: stack.item, count: left } : null;
  return true;
}

// Puts an equipable item into its slots and takes off every item it displaces (REQ-59). A displaced item leaves all of its slots,
// so a two-handed item displaced by a one-handed one leaves both hands. Returns the items taken off, each once.
function wear(inv: Inventory, item: ItemDef): ItemDef[] {
  const slots = itemTypeOf(item).slots;
  const displaced = displacedBy(inv, item);
  for (const gone of displaced) {
    for (const slot of Object.keys(inv.equipped)) {
      if (inv.equipped[slot]?.id === gone.id) {
        inv.equipped[slot] = null;
      }
    }
  }
  for (const slot of slots) {
    inv.equipped[slot] = item;
  }
  return displaced;
}

// The items putting this one on would take off, each once, without changing anything.
function displacedBy(inv: Inventory, item: ItemDef): ItemDef[] {
  const displaced: ItemDef[] = [];
  for (const slot of itemTypeOf(item).slots) {
    const held = inv.equipped[slot];
    if (held && !displaced.some((d) => d.id === held.id)) {
      displaced.push(held);
    }
  }
  return displaced;
}

// Equips the item in a bag cell (REQ-59). It leaves its cell, and the item it displaces goes back to the bag in that same cell,
// so an equip never needs a free cell. Returns false, and changes nothing, when the cell is empty or its item cannot be equipped.
// An equip that would leave the weapon slot empty is refused too: a shield over a two-hand weapon would take the weapon off,
// and the whelp always attacks with something (Status effects 03, out of scope). Equip a one-hand weapon first.
// An equip that takes off two items (a two-hand weapon over a one-hand weapon and a shield) needs a free bag cell for the
// second; with none it is refused, and nothing changes.
export function equipFromBag(inv: Inventory, cell: number): boolean {
  const stack = inv.bag[cell];
  if (!stack || !isEquipable(stack.item) || leavesNoWeapon(inv, stack.item)) {
    return false;
  }
  const extra = displacedBy(inv, stack.item).length - 1;
  if (extra > 0 && inv.bag.filter((c) => c === null).length < extra) {
    return false;
  }
  inv.bag[cell] = null;
  const displaced = wear(inv, stack.item);
  displaced.forEach((item, i) => {
    if (i === 0) {
      inv.bag[cell] = { item, count: 1 };
    } else if (addItem(inv, item, 1) !== 0) {
      throw new Error(`No room in the bag for ${item.name} after an equip. Check the slot and item tables in config/.`);
    }
  });
  return true;
}

// True when putting this item on would take off the weapon and put none on: it shares a slot with a held weapon (a shield
// over a two-hand weapon) without filling the weapon slot itself.
function leavesNoWeapon(inv: Inventory, item: ItemDef): boolean {
  const slots = itemTypeOf(item).slots;
  const held = inv.equipped.weapon;
  if (!held || slots.includes("weapon")) {
    return false;
  }
  return slots.some((slot) => inv.equipped[slot] === held);
}

// The weapon the whelp attacks with: the one in its weapon slot (REQ-62). Throws when that slot is empty, which the starting loadout rules out.
export function equippedWeapon(inv: Inventory, table: readonly WeaponDef[] = WEAPONS): WeaponDef {
  const item = inv.equipped.weapon;
  if (!item?.weaponId) {
    throw new Error("No weapon is equipped. Check START_EQUIPPED_ITEM_IDS in config/equipment.ts.");
  }
  return findWeapon(item.weaponId, table);
}

// The starting inventory (REQ-61): the start bag items go in the bag, and the start equipped items are put on.
export function createStartingInventory(): Inventory {
  const inv = createInventory();
  for (const id of START_BAG_ITEM_IDS) {
    if (addItem(inv, itemDef(id), 1) !== 0) {
      throw new Error(`The starting bag cannot hold "${id}". Check START_BAG_ITEM_IDS in config/equipment.ts.`);
    }
  }
  for (const id of START_EQUIPPED_ITEM_IDS) {
    const item = itemDef(id);
    if (!isEquipable(item)) {
      throw new Error(`"${id}" is not equipable, so it cannot start equipped. Check START_EQUIPPED_ITEM_IDS in config/equipment.ts.`);
    }
    if (wear(inv, item).length > 0) {
      throw new Error(`Two starting items share a slot near "${id}". Check START_EQUIPPED_ITEM_IDS in config/equipment.ts.`);
    }
  }
  return inv;
}

// Checks the item, type and slot tables at startup, so a bad entry fails at startup and not in play (REQ-56, REQ-57, REQ-63).
export function validateItems(
  types: readonly ItemTypeDef[] = ITEM_TYPES,
  items: readonly ItemDef[] = ITEMS,
  slots: readonly { id: string }[] = EQUIPMENT_SLOTS,
  weapons: readonly WeaponDef[] = WEAPONS,
  startBag: readonly string[] = START_BAG_ITEM_IDS,
  startEquipped: readonly string[] = START_EQUIPPED_ITEM_IDS,
): void {
  const slotIds = new Set<string>();
  for (const slot of slots) {
    if (slotIds.has(slot.id)) {
      throw new Error(`Two equipment slots share the id "${slot.id}". Fix config/equipment.ts.`);
    }
    slotIds.add(slot.id);
  }

  const typeIds = new Set<string>();
  for (const type of types) {
    if (typeIds.has(type.id)) {
      throw new Error(`Two item types share the id "${type.id}". Fix config/items.ts.`);
    }
    typeIds.add(type.id);
    for (const slot of type.slots) {
      if (!slotIds.has(slot)) {
        throw new Error(`Item type "${type.id}" uses the slot "${slot}", which is not in config/equipment.ts.`);
      }
    }
    if (!Number.isInteger(type.stackMax) || type.stackMax < 1) {
      throw new Error(`Item type "${type.id}" needs a stack limit of at least 1. Fix it in config/items.ts.`);
    }
    if (type.slots.length > 0 && type.stackMax !== 1) {
      throw new Error(`Equipable item type "${type.id}" must not stack. Set its stack limit to 1 in config/items.ts.`);
    }
  }

  const itemIds = new Set<string>();
  for (const item of items) {
    if (itemIds.has(item.id)) {
      throw new Error(`Two items share the id "${item.id}". Fix config/items.ts.`);
    }
    itemIds.add(item.id);
    if (!typeIds.has(item.type)) {
      throw new Error(`Item ${item.name} has unknown type "${item.type}". Fix config/items.ts.`);
    }
    if (item.weaponId === undefined && types.some((t) => t.id === item.type && t.slots.includes("weapon"))) {
      throw new Error(`Item ${item.name} fills the weapon slot, so it needs a weaponId. Set it in config/items.ts.`);
    }
    if (item.weaponId !== undefined && !weapons.some((w) => w.id === item.weaponId)) {
      throw new Error(`Item ${item.name} names the weapon "${item.weaponId}", which is not in config/weapons.ts.`);
    }
    // Status effects 03, REQ-120: a shield's or armour's Defence and resistances.
    validateArmourItem(item);
    // Shop 01, REQ-102: every item has a whole-number price of 0 or more.
    validatePrice(item);
  }

  for (const id of [...startBag, ...startEquipped]) {
    if (!itemIds.has(id)) {
      throw new Error(`The starting loadout names "${id}", which is not in config/items.ts.`);
    }
  }
  const worn = new Set<string>();
  for (const id of startEquipped) {
    const item = items.find((i) => i.id === id);
    if (!item) continue;
    const type = types.find((t) => t.id === item.type);
    if (!type || type.slots.length === 0) {
      throw new Error(`"${id}" is not equipable, so it cannot start equipped. Check START_EQUIPPED_ITEM_IDS in config/equipment.ts.`);
    }
    for (const slot of type.slots) {
      if (worn.has(slot)) {
        throw new Error(`Two starting items share the ${slot} slot. Check START_EQUIPPED_ITEM_IDS in config/equipment.ts.`);
      }
      worn.add(slot);
    }
  }
}
