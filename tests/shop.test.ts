// Checks for the shop (Shop 02, REQ-106, REQ-107): buying and selling move items and gold, all or nothing, and each
// refusal changes nothing. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { KEYBOARD_DEVICE } from "../src/config/players";
import { BAG_CELLS, itemDef } from "../src/config/items";
import { SHOP_CELLS, SHOP_START_GOLD, SHOP_START_STOCK } from "../src/config/shop";
import { addItem, BagStack } from "../src/state/inventory";
import { createPartyMember, PartyMember } from "../src/state/party";
import { buy, createShop, restockShop, sell, Shop, validateShopConfig } from "../src/state/shop";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

const SWORD = itemDef("sword"); // price 20, sells for 10
const SCALE = itemDef("whelp-scale"); // price 2, sells for 1, stacks to 100

// A member with an empty bag and the given gold.
function member(gold: number): PartyMember {
  const m = createPartyMember(KEYBOARD_DEVICE, 0);
  m.inventory.bag.fill(null);
  m.gold = gold;
  return m;
}

function count(grid: readonly (BagStack | null)[], id: string): number {
  return grid.reduce((n, s) => n + (s?.item.id === id ? s.count : 0), 0);
}

// A snapshot of everything a trade can change, so a refusal can be checked to change nothing.
function snapshot(m: PartyMember, shop: Shop): string {
  const cells = (g: readonly (BagStack | null)[]) => g.map((s) => (s ? `${s.item.id}:${s.count}` : "-")).join(",");
  return `${m.gold}|${shop.gold}|${cells(m.inventory.bag)}|${cells(shop.stock)}`;
}

function snapshotStock(shop: Shop): string {
  return shop.stock.map((s) => (s ? `${s.item.id}:${s.count}` : "-")).join(",");
}

// REQ-107: the shop starts from config.
{
  const shop = createShop();
  check("the shopkeeper starts with the config gold", shop.gold === SHOP_START_GOLD, `${shop.gold}`);
  check("the shopkeeper's grid has the config size", shop.stock.length === SHOP_CELLS);
  check(
    "the shopkeeper starts with the config stock",
    SHOP_START_STOCK.every((e) => count(shop.stock, e.itemId) === e.count),
  );
  check("the shipped shop config passes", errorOf(() => validateShopConfig()) === "", errorOf(() => validateShopConfig()));
  check("a negative starting gold fails", errorOf(() => validateShopConfig(-1)).includes("gold"));
  check("an unknown stock item fails and names it", errorOf(() => validateShopConfig(0, [{ itemId: "nope", count: 1 }])).includes('"nope"'));
  check("a stock count of 0 fails", errorOf(() => validateShopConfig(0, [{ itemId: "sword", count: 0 }])).includes("at least 1"));
  check("stock that overflows the grid fails", errorOf(() => validateShopConfig(0, [{ itemId: "sword", count: 2 }], 1)).includes("does not fit"));
}

// REQ-106, REQ-107: buy one sword with enough gold.
{
  const m = member(50);
  const shop = createShop(0, [{ itemId: "sword", count: 1 }]);
  check("a buy with enough gold goes through", buy(m, shop, 0, "one") === null);
  check("the player's gold goes down by the price", m.gold === 30, `${m.gold}`);
  check("the shopkeeper's gold goes up by the price", shop.gold === 20, `${shop.gold}`);
  check("the sword is in the bag", count(m.inventory.bag, "sword") === 1);
  check("buying the last one empties the shopkeeper's cell", shop.stock[0] === null);

  // REQ-107: sell it back, and it reappears in the shopkeeper's grid.
  check("selling it back goes through", sell(m, shop, m.inventory.bag.findIndex((s) => s?.item.id === "sword"), "one") === null);
  check("the sword is back in the shopkeeper's grid", count(shop.stock, "sword") === 1);
  check("the player is paid half", m.gold === 40, `${m.gold}`);
  check("the shopkeeper pays half", shop.gold === 10, `${shop.gold}`);
  check("the sword left the bag", count(m.inventory.bag, "sword") === 0);
}

// Refusal: not enough gold.
{
  const m = member(19);
  const shop = createShop(0, [{ itemId: "sword", count: 1 }]);
  const before = snapshot(m, shop);
  check("too little gold refuses the buy", buy(m, shop, 0, "one") === "Not enough gold");
  check("a refused buy changes nothing", snapshot(m, shop) === before);
}

// Refusal: no room in bag. A full bag of swords leaves no cell for another.
{
  const m = member(100);
  for (let i = 0; i < BAG_CELLS; i++) addItem(m.inventory, SWORD, 1);
  const shop = createShop(0, [{ itemId: "sword", count: 1 }]);
  const before = snapshot(m, shop);
  check("a full bag refuses the buy", buy(m, shop, 0, "one") === "No room in bag");
  check("a refused buy changes nothing", snapshot(m, shop) === before);
}

// Edge case: a stack that only partly fits. Buy stack is refused, Buy one still works.
{
  const m = member(1000);
  for (let i = 0; i < BAG_CELLS - 1; i++) addItem(m.inventory, SWORD, 1);
  addItem(m.inventory, SCALE, 99);
  const shop = createShop(0, [{ itemId: "whelp-scale", count: 5 }]);
  const before = snapshot(m, shop);
  check("a stack that only partly fits refuses Buy stack", buy(m, shop, 0, "stack") === "No room in bag");
  check("the refused stack changes nothing", snapshot(m, shop) === before);
  check("Buy one still works while one fits", buy(m, shop, 0, "one") === null);
  check("the one bought tops up the bag's stack", count(m.inventory.bag, "whelp-scale") === 100);
  check("the shopkeeper's stack is one smaller", shop.stock[0]?.count === 4);
}

// Edge case: Buy stack is all or nothing against gold.
{
  const m = member(9);
  const shop = createShop(0, [{ itemId: "whelp-scale", count: 5 }]);
  const before = snapshot(m, shop);
  check("too little gold for the whole stack refuses Buy stack", buy(m, shop, 0, "stack") === "Not enough gold");
  check("the refused stack buy changes nothing", snapshot(m, shop) === before);
  m.gold = 10;
  check("exactly enough gold buys the stack", buy(m, shop, 0, "stack") === null);
  check("the whole stack moved", count(m.inventory.bag, "whelp-scale") === 5 && shop.stock[0] === null && m.gold === 0);
}

// REQ-106: sell a stack of scales; both golds change and the stack moves to the shopkeeper's grid.
{
  const m = member(0);
  addItem(m.inventory, SCALE, 10);
  const shop = createShop(100, [{ itemId: "whelp-scale", count: 3 }]);
  check("Sell stack goes through", sell(m, shop, 0, "stack") === null);
  check("the player is paid for every item", m.gold === 10, `${m.gold}`);
  check("the shopkeeper paid for every item", shop.gold === 90, `${shop.gold}`);
  check("the stack tops up the shopkeeper's matching stack", shop.stock[0]?.count === 13 && shop.stock[1] === null);
  check("selling the last of a stack empties the bag cell", m.inventory.bag[0] === null);
}

// Refusal: the shopkeeper can't pay. Sell stack is all or nothing against its gold.
{
  const m = member(0);
  addItem(m.inventory, SCALE, 10);
  const shop = createShop(9, []);
  const before = snapshot(m, shop);
  check("a shopkeeper short of gold refuses Sell stack", sell(m, shop, 0, "stack") === "Shopkeeper can't pay");
  check("the refused sell changes nothing", snapshot(m, shop) === before);
  check("Sell one still works when it can pay for one", sell(m, shop, 0, "one") === null && shop.gold === 8 && m.gold === 1);

  const broke = createShop(0, []);
  addItem(m.inventory, SWORD, 1);
  const swordCell = m.inventory.bag.findIndex((s) => s?.item.id === "sword");
  check("a shopkeeper with no gold refuses a sword", sell(m, broke, swordCell, "one") === "Shopkeeper can't pay");
}

// Edge case: an item that sells for 0 can be sold to a shopkeeper with no gold.
{
  const m = member(0);
  const shop = createShop(0, []);
  // A pebble priced 1 sells for 0 (Shop 01 edge cases).
  m.inventory.bag[0] = { item: { id: "pebble", name: "Pebble", type: "material", price: 1 }, count: 1 };
  check("an item that sells for 0 sells to a broke shopkeeper", sell(m, shop, 0, "one") === null && count(shop.stock, "pebble") === 1);
}

// Refusal: the shopkeeper's grid is full with nothing to top up.
{
  const m = member(0);
  addItem(m.inventory, SCALE, 1);
  const shop = createShop(1000, [{ itemId: "sword", count: 2 }], 2);
  const before = snapshot(m, shop);
  check("a full shopkeeper's grid refuses the sell", sell(m, shop, 0, "one") === "Shopkeeper has no room");
  check("the refused sell changes nothing", snapshot(m, shop) === before);
}

// Edge cases: a full shopkeeper's grid still takes a sell that tops up a matching stack, and Sell stack is refused
// when only part of the stack would fit (all or nothing), while Sell one still works.
{
  const m = member(0);
  addItem(m.inventory, SCALE, 2);
  const shop = createShop(1000, [{ itemId: "whelp-scale", count: 99 }, { itemId: "sword", count: 1 }], 2);
  const before = snapshot(m, shop);
  check("Sell stack is refused when only part of it fits", sell(m, shop, 0, "stack") === "Shopkeeper has no room");
  check("the refused partial sell changes nothing", snapshot(m, shop) === before);
  check("Sell one tops up the matching stack in a full grid", sell(m, shop, 0, "one") === null && shop.stock[0]?.count === 100);
}

// Trading on an empty cell does nothing.
{
  const m = member(100);
  const shop = createShop(100, []);
  const before = snapshot(m, shop);
  check("buying from an empty cell does nothing", buy(m, shop, 0, "one") === null && snapshot(m, shop) === before);
  check("selling from an empty cell does nothing", sell(m, shop, 0, "one") === null && snapshot(m, shop) === before);
}

// Prices stay fixed (edge case): buying then selling back never gains gold.
{
  const m = member(20);
  const shop = createShop(100, [{ itemId: "sword", count: 1 }]);
  buy(m, shop, 0, "one");
  sell(m, shop, m.inventory.bag.findIndex((s) => s?.item.id === "sword"), "one");
  check("a buy and sell back loses gold", m.gold < 20, `${m.gold}`);
}

// Shop 03, REQ-109: a restock adds gold, tops up matching stacks first, then fills empty cells.
{
  const shop = createShop(10, [{ itemId: "whelp-scale", count: 99 }]);
  const added = restockShop(shop, { gold: 50, items: [{ item: "whelp-scale", count: 3 }, { item: "sword", count: 1 }] });
  check("a restock reports that it added something", added);
  check("a restock adds its gold", shop.gold === 60, `${shop.gold}`);
  check("a restock tops up the matching stack first", shop.stock[0]?.count === 100, `${shop.stock[0]?.count}`);
  check("the rest of the stack takes the next empty cell", shop.stock[1]?.item.id === "whelp-scale" && shop.stock[1].count === 2);
  check("a new item fills the next empty cell", shop.stock[2]?.item.id === "sword" && shop.stock[2].count === 1);
  restockShop(shop, { gold: 50, items: [] });
  check("every restock counts, so the gold rises again", shop.gold === 110, `${shop.gold}`);
}

// A full grid loses the items that don't fit, and the gold is still added.
{
  const shop = createShop(0, [{ itemId: "sword", count: 2 }], 2);
  const before = snapshotStock(shop);
  const added = restockShop(shop, { gold: 25, items: [{ item: "pike", count: 1 }] });
  check("a full grid still adds the gold", shop.gold === 25, `${shop.gold}`);
  check("a full grid loses the items that don't fit", snapshotStock(shop) === before);
  check("gold alone still counts as new stock", added);
  check("items that all fail to fit with no gold add nothing", restockShop(shop, { gold: 0, items: [{ item: "pike", count: 1 }] }) === false);
}

// An empty restock, or none at all, changes nothing.
{
  const shop = createShop();
  const before = `${shop.gold}|${snapshotStock(shop)}`;
  check("a Trial with no restock adds nothing", restockShop(shop, undefined) === false && `${shop.gold}|${snapshotStock(shop)}` === before);
  check("an empty restock adds nothing", restockShop(shop, { gold: 0, items: [] }) === false && `${shop.gold}|${snapshotStock(shop)}` === before);
}

console.log(failures === 0 ? "All shop checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
