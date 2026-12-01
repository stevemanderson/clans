// Item prices (Shop 01, REQ-102). Pure functions with no Phaser import, so they can be checked without a renderer.
// Every item has a buy price in config/items.ts, and sells for SELL_RATIO of it, rounded down.
import { ItemDef, SELL_RATIO } from "../config/items";

// What the item costs to buy, in gold.
export function buyPrice(item: ItemDef): number {
  return item.price;
}

// What the item sells for, in gold: its buy price times the sell ratio, rounded down. An item priced 0 or 1 sells for 0.
export function sellPrice(item: ItemDef, ratio: number = SELL_RATIO): number {
  return Math.floor(buyPrice(item) * ratio);
}

// Checks one item's price at startup (REQ-102): missing, negative or fractional fails, naming the item.
export function validatePrice(item: ItemDef): void {
  const price: unknown = item.price;
  if (typeof price !== "number" || !Number.isInteger(price) || price < 0) {
    throw new Error(`Item ${item.name} needs a price: a whole number of 0 or more. Set it in config/items.ts.`);
  }
}
