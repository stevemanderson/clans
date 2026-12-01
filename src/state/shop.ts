// The shop (Shop 02, REQ-106, REQ-107): the shopkeeper's gold and stock, and the trades between it and a player.
// Plain functions with no Phaser import, so every trade and refusal is testable without a renderer. The shop record
// lives outside the scene and rides through scene init data like the completed set, so it outlasts a Trial.
import { SHOP_CELLS, SHOP_START_GOLD, SHOP_START_STOCK } from "../config/shop";
import type { ShopRestock } from "../config/trials";
import { ItemDef, itemDef, ITEMS } from "../config/items";
import { addToCells, BagStack } from "./inventory";
import type { PartyMember } from "./party";
import { buyPrice, sellPrice } from "./prices";

export interface Shop {
  gold: number;
  // One entry per cell of the shopkeeper's grid, in row order. Null is an empty cell.
  stock: (BagStack | null)[];
}

// How much of a stack a trade moves: one item, or the whole stack (REQ-106).
export type TradeAmount = "one" | "stack";

// Why a trade was refused (REQ-106 and its edge cases). Each is shown as-is on the shop page's detail line.
export type TradeRefusal = "Not enough gold" | "No room in bag" | "Shopkeeper can't pay" | "Shopkeeper has no room";

// null when the trade went through. Otherwise the reason, and nothing changed.
export type TradeResult = TradeRefusal | null;

// A fresh shop from config (REQ-107).
export function createShop(
  gold: number = SHOP_START_GOLD,
  stock: readonly { itemId: string; count: number }[] = SHOP_START_STOCK,
  cells: number = SHOP_CELLS,
  items: readonly ItemDef[] = ITEMS,
): Shop {
  const grid: (BagStack | null)[] = Array.from({ length: cells }, () => null);
  for (const entry of stock) {
    if (addToCells(grid, itemDef(entry.itemId, items), entry.count) !== 0) {
      throw new Error(`The shopkeeper's stock does not fit its ${cells} cells at "${entry.itemId}". Fix config/shop.ts.`);
    }
  }
  return { gold, stock: grid };
}

// Checks the shop config at startup, so a bad entry fails there and not in play (REQ-107). Every error names the problem.
export function validateShopConfig(
  gold: number = SHOP_START_GOLD,
  stock: readonly { itemId: string; count: number }[] = SHOP_START_STOCK,
  cells: number = SHOP_CELLS,
  items: readonly ItemDef[] = ITEMS,
): void {
  if (!Number.isInteger(gold) || gold < 0) {
    throw new Error(`The shopkeeper's starting gold must be a whole number of 0 or more, not ${gold}. Fix config/shop.ts.`);
  }
  for (const entry of stock) {
    if (!items.some((i) => i.id === entry.itemId)) {
      throw new Error(`The shopkeeper's stock names "${entry.itemId}", which is not in config/items.ts.`);
    }
    if (!Number.isInteger(entry.count) || entry.count < 1) {
      throw new Error(`The shopkeeper's stock of "${entry.itemId}" needs a count of at least 1. Fix config/shop.ts.`);
    }
  }
  createShop(gold, stock, cells, items);
}

// How many of `count` this item would fit in a grid, by the bag's stacking rules, without changing the grid.
function roomFor(grid: readonly (BagStack | null)[], item: ItemDef, count: number): number {
  const copy = grid.map((s) => (s ? { item: s.item, count: s.count } : null));
  return count - addToCells(copy, item, count);
}

// Takes `count` from a cell. The last one taken empties it (Shop 02 edge cases).
function takeFrom(grid: (BagStack | null)[], cell: number, count: number): void {
  const stack = grid[cell]!;
  grid[cell] = stack.count > count ? { item: stack.item, count: stack.count - count } : null;
}

function amountOf(stack: BagStack, amount: TradeAmount): number {
  return amount === "one" ? 1 : stack.count;
}

// Buys one item, or the whole stack, from the shopkeeper's cell into the member's bag (REQ-106, REQ-107). All or
// nothing: the member must afford every item and the bag must hold every item, or nothing changes. Buying from an
// empty cell does nothing and returns null.
export function buy(member: PartyMember, shop: Shop, cell: number, amount: TradeAmount): TradeResult {
  const stack = shop.stock[cell];
  if (!stack) {
    return null;
  }
  const count = amountOf(stack, amount);
  const cost = buyPrice(stack.item) * count;
  if (member.gold < cost) {
    return "Not enough gold";
  }
  if (roomFor(member.inventory.bag, stack.item, count) < count) {
    return "No room in bag";
  }
  addToCells(member.inventory.bag, stack.item, count);
  takeFrom(shop.stock, cell, count);
  member.gold -= cost;
  shop.gold += cost;
  return null;
}

// Sells one item, or the whole stack, from the member's bag cell to the shopkeeper (REQ-106, REQ-107). The item joins
// the shopkeeper's stock, topping up a matching stack first and then the first empty cell. All or nothing: the
// shopkeeper must pay for every item and hold every item, or nothing changes. Selling from an empty cell does nothing.
export function sell(member: PartyMember, shop: Shop, cell: number, amount: TradeAmount): TradeResult {
  const stack = member.inventory.bag[cell];
  if (!stack) {
    return null;
  }
  const count = amountOf(stack, amount);
  const pay = sellPrice(stack.item) * count;
  if (shop.gold < pay) {
    return "Shopkeeper can't pay";
  }
  if (roomFor(shop.stock, stack.item, count) < count) {
    return "Shopkeeper has no room";
  }
  addToCells(shop.stock, stack.item, count);
  takeFrom(member.inventory.bag, cell, count);
  shop.gold -= pay;
  member.gold += pay;
  return null;
}

// Adds a Trial's restock to the shop (Shop 03, REQ-109): its gold, and its items, topping up matching stacks first and
// then filling empty cells. Items that don't fit are lost, and the gold is still added. A Trial with no restock changes
// nothing. Returns true when the shop gained anything, for the results screen's "new stock" line.
export function restockShop(shop: Shop, restock: ShopRestock | undefined): boolean {
  if (!restock) {
    return false;
  }
  let added = restock.gold > 0;
  shop.gold += restock.gold;
  for (const entry of restock.items) {
    const item = itemDef(entry.item);
    if (addToCells(shop.stock, item, entry.count) < entry.count) {
      added = true;
    }
  }
  return added;
}
