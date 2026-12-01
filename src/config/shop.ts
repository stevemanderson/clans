// The shopkeeper's starting gold and stock (Shop 02, REQ-107). Placeholder values, to tune in playtesting.
// No Phaser import, so state code can read it too. Checked at startup by validateShopConfig() in state/shop.ts.

// The shopkeeper's stock is a grid of SHOP_COLS by SHOP_ROWS cells, stacking by the bag's rules (REQ-105).
export const SHOP_COLS = 6;
export const SHOP_ROWS = 6;
export const SHOP_CELLS = SHOP_COLS * SHOP_ROWS;

// The gold the shopkeeper starts with: a whole number of 0 or more. It pays for what players sell.
export const SHOP_START_GOLD = 200;

// What the shopkeeper starts with, by item id from config/items.ts, filled into the grid in this order.
export const SHOP_START_STOCK: readonly { itemId: string; count: number }[] = [
  { itemId: "sword", count: 1 },
  { itemId: "pike", count: 1 },
  { itemId: "bow", count: 1 },
];
