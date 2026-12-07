// Items and the bag (PRD 16). Each item has one item type, and the type sets its equipment slots and its submenu options.
// Adding an item is one entry in ITEMS. Adding a type is one entry in ITEM_TYPES. No Phaser import, so state code can read them too.
// Item art is a placeholder: the bag shows the first letter of the name.
import type { ResistKind } from "./effects";

// The bag is a grid of BAG_COLS by BAG_ROWS cells. Every item takes one cell (REQ-55).
export const BAG_COLS = 6;
export const BAG_ROWS = 6;
export const BAG_CELLS = BAG_COLS * BAG_ROWS;

// The chest (Academy and Trials 05, REQ-79) is a grid of CHEST_COLS by CHEST_ROWS cells, one per dorm room.
// Steve sets its size with these two values.
export const CHEST_COLS = 12;
export const CHEST_ROWS = 12;
export const CHEST_CELLS = CHEST_COLS * CHEST_ROWS;

// Gold and prices (Shop 01, REQ-102, REQ-103). An item sells for SELL_RATIO of its buy price, rounded down.
// Each player starts with START_GOLD.
export const SELL_RATIO = 0.5;
export const START_GOLD = 0;

// A submenu option. Each one is a behaviour the inventory page knows (REQ-58).
export type ItemOption = "equip" | "unequip";

// The text shown in the submenu for each option.
export const ITEM_OPTION_LABELS: Readonly<Record<ItemOption, string>> = { equip: "Equip", unequip: "Unequip" };

export interface ItemTypeDef {
  id: string;
  // The equipment slots an item of this type fills, by slot id from config/equipment.ts. Empty means it cannot be equipped (REQ-56).
  slots: readonly string[];
  // How many of an item fit in one bag cell (REQ-55). An equipable item is 1, so it never stacks.
  stackMax: number;
  // The submenu options for an item of this type (REQ-56, REQ-58).
  options: readonly ItemOption[];
}

export const ITEM_TYPES: readonly ItemTypeDef[] = [
  { id: "material", slots: [], stackMax: 100, options: [] },
  { id: "one-hand-weapon", slots: ["weapon"], stackMax: 1, options: ["equip"] },
  { id: "two-hand-weapon", slots: ["weapon", "offHand"], stackMax: 1, options: ["equip"] },
  // Shields and armour (Status effects 03, REQ-120): one slot each.
  { id: "shield", slots: ["offHand"], stackMax: 1, options: ["equip"] },
  { id: "head-armour", slots: ["head"], stackMax: 1, options: ["equip"] },
  { id: "chest-armour", slots: ["chest"], stackMax: 1, options: ["equip"] },
  { id: "leg-armour", slots: ["legs"], stackMax: 1, options: ["equip"] },
  { id: "foot-armour", slots: ["feet"], stackMax: 1, options: ["equip"] },
];

// How an item looks on the whelp (Inventory preview, REQ-PREVIEW-3, REQ-PREVIEW-10), for one slot it fills.
export interface ItemOverlay {
  // The gear drawing to use at each stage, by stage id, from GEAR_DRAWINGS in config/whelp-art.ts. A stage with none draws the placeholder.
  drawings?: Readonly<Record<string, string>>;
  // The tags of the whelp's parts this item hides while it is worn (a crest, a tail).
  hides?: readonly string[];
}

export interface ItemDef {
  id: string;
  name: string;
  // The id of the item type in ITEM_TYPES.
  type: string;
  // What the item costs to buy, in gold: a whole number of 0 or more (Shop 01, REQ-102). It sells for less (SELL_RATIO).
  price: number;
  // For a weapon: the id of its entry in config/weapons.ts. The whelp attacks with the weapon it has equipped (REQ-62).
  weaponId?: string;
  // The colour of the item's placeholder shape on the whelp's preview, where it has no drawing (REQ-PREVIEW-4). Grey when left out.
  color?: number;
  // How the item looks when worn, by the slot it fills; a two-hand item gives one entry (REQ-PREVIEW-3). Left out, the item is a placeholder shape.
  overlay?: Readonly<Record<string, ItemOverlay>>;
  // For a shield or armour (Status effects 03, REQ-120): added to the wearer's Defence total.
  defenceBonus?: number;
  // For a shield or armour: the wearer's resistance to each effect, from 0 to 1 (0.25 is 25%). Resistances add up across
  // everything worn, capped at 1 (REQ-121).
  resist?: Partial<Record<ResistKind, number>>;
}

export const ITEMS: readonly ItemDef[] = [
  { id: "whelp-scale", name: "Whelp scale", type: "material", price: 2 },
  { id: "sword", name: "Sword", type: "one-hand-weapon", price: 20, weaponId: "sword", color: 0xc0c8d8 },
  { id: "bow", name: "Bow", type: "two-hand-weapon", price: 30, weaponId: "bow", color: 0x8a5a2b },
  { id: "pike", name: "Pike", type: "two-hand-weapon", price: 25, weaponId: "pike", color: 0xb89a5a },
  // Prices are placeholders (Shop 01), to tune in playtesting.
  // Shields and armour (Status effects 03). Defence and resistances are placeholders, to tune in playtesting.
  { id: "wooden-shield", name: "Wooden shield", type: "shield", price: 15, defenceBonus: 1, color: 0x8a5a2b },
  { id: "frost-shield", name: "Frost shield", type: "shield", price: 40, defenceBonus: 1, resist: { freeze: 0.5 }, color: 0x7ad0f0 },
  { id: "leather-cap", name: "Leather cap", type: "head-armour", price: 10, defenceBonus: 1, color: 0xa0703a, overlay: { head: { drawings: { welp: "example-cap", fledgling: "example-cap", integrum: "example-cap" } } } },
  { id: "leather-vest", name: "Leather vest", type: "chest-armour", price: 20, defenceBonus: 2, resist: { poison: 0.1 }, color: 0xa0703a },
  { id: "leather-leggings", name: "Leather leggings", type: "leg-armour", price: 15, defenceBonus: 1, color: 0x8a5e30 },
  { id: "leather-boots", name: "Leather boots", type: "foot-armour", price: 12, defenceBonus: 1, resist: { lightning: 0.25 }, color: 0x6e4a28 },
];

// The item with this id. Throws when there is none, which validateItems rules out at startup.
export function itemDef(id: string, items: readonly ItemDef[] = ITEMS): ItemDef {
  const item = items.find((i) => i.id === id);
  if (!item) {
    throw new Error(`No item "${id}" in config/items.ts.`);
  }
  return item;
}
