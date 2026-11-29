// Inventory rules (PRD 09). Pure functions with no Phaser import, so they can be checked without a renderer.
import type { ItemDef } from "../config/loot";

export interface InventoryEntry {
  item: ItemDef;
  count: number;
}

export type Inventory = InventoryEntry[];

// Shown in the pause menu when the inventory has no items (REQ-27).
export const EMPTY_INVENTORY_TEXT = "No items yet";

export function createInventory(): Inventory {
  return [];
}

// Adds `count` of an item. An item already held adds to its existing row, so it never gets a second row (PRD 09 edge cases).
// A new item gets a new row at the end, so rows stay in the order they were first gained.
// A count below one changes nothing.
export function addItem(inv: Inventory, item: ItemDef, count: number): void {
  if (count < 1) {
    return;
  }
  const row = inv.find((entry) => entry.item.id === item.id);
  if (row) {
    row.count += count;
  } else {
    inv.push({ item, count });
  }
}

// One line per item for the pause menu, e.g. "Whelp scale  x2", or the empty-state text when there are no items (REQ-27).
export function inventoryLines(inv: Inventory): string[] {
  if (inv.length === 0) {
    return [EMPTY_INVENTORY_TEXT];
  }
  return inv.map((entry) => `${entry.item.name}  x${entry.count}`);
}
