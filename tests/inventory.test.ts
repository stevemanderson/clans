// Checks for the bag and the loot rules (PRD 09, PRD 16): stacking into cells, the stack limit, a full bag, and the menu toggle.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { BAG_CELLS, CHEST_CELLS, CHEST_COLS, CHEST_ROWS, itemDef } from "../src/config/items";
import { LOOT_ITEM, LOOT_PER_DEFEAT } from "../src/config/loot";
import { addItem, createChest, createInventory, moveStack } from "../src/state/inventory";
import { nextMenuOpen } from "../src/state/menu";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const SWORD = itemDef("sword");
const STACK_MAX = 100;

// REQ-55: the bag is a 6 by 6 grid of 36 cells, and a new bag is empty.
{
  const inv = createInventory();
  check("REQ-55: the bag has 36 cells", BAG_CELLS === 36 && inv.bag.length === 36);
  check("REQ-55: a new bag is empty", inv.bag.every((cell) => cell === null));
}

// REQ-55: a stackable item shows a count in one cell, and an equipable takes one cell each and never stacks.
{
  const inv = createInventory();
  addItem(inv, LOOT_ITEM, LOOT_PER_DEFEAT);
  addItem(inv, LOOT_ITEM, LOOT_PER_DEFEAT);
  const used = inv.bag.filter((c) => c !== null);
  check("REQ-55: two whelp scales share one cell", used.length === 1, `cells ${used.length}`);
  check("REQ-55: the cell counts both", used[0]?.count === 2, `count ${used[0]?.count}`);
}

// REQ-55: past the stack limit the extra goes to a new cell.
{
  const inv = createInventory();
  const left = addItem(inv, LOOT_ITEM, STACK_MAX + 1);
  const used = inv.bag.filter((c) => c !== null);
  check("REQ-55: 101 scales take two cells", used.length === 2 && left === 0, `cells ${used.length}, left ${left}`);
  check("REQ-55: the first cell is full at the limit", used[0]?.count === STACK_MAX, `count ${used[0]?.count}`);
  check("REQ-55: the second cell holds the extra one", used[1]?.count === 1, `count ${used[1]?.count}`);
}

// Equipables never stack: two swords take two cells.
{
  const inv = createInventory();
  addItem(inv, SWORD, 1);
  addItem(inv, SWORD, 1);
  const used = inv.bag.filter((c) => c !== null);
  check("two swords take two cells", used.length === 2 && used.every((c) => c?.count === 1), `cells ${used.length}`);
}

// REQ-64: a full bag returns what did not fit. A drop joins its own stack even when the bag is otherwise full.
{
  const inv = createInventory();
  for (let i = 0; i < BAG_CELLS; i++) {
    inv.bag[i] = { item: itemDef("sword"), count: 1 };
  }
  inv.bag[0] = { item: LOOT_ITEM, count: 5 };
  check("REQ-64: a drop of a stack with room joins it in a full bag", addItem(inv, LOOT_ITEM, 1) === 0 && inv.bag[0]?.count === 6);

  const full = createInventory();
  for (let i = 0; i < BAG_CELLS; i++) {
    full.bag[i] = { item: SWORD, count: 1 };
  }
  check("REQ-64: a full bag of swords returns a new scale as left over", addItem(full, LOOT_ITEM, 1) === 1);

  const joins = createInventory();
  for (let i = 1; i < BAG_CELLS; i++) {
    joins.bag[i] = { item: SWORD, count: 1 };
  }
  joins.bag[0] = { item: LOOT_ITEM, count: 99 };
  check("REQ-64: a scale under the limit joins its stack in a full bag", addItem(joins, LOOT_ITEM, 1) === 0 && joins.bag[0]?.count === 100);
  check("REQ-64: a stack already at the limit needs a free cell", addItem(joins, LOOT_ITEM, 1) === 1);
}

// A count below one changes nothing.
{
  const inv = createInventory();
  const left = addItem(inv, LOOT_ITEM, 0);
  check("a zero count adds nothing", inv.bag.every((c) => c === null) && left === 0);
}

// REQ-79: a new chest is a 12 by 12 grid of 144 cells, and starts empty, set by the config constants.
{
  const chest = createChest();
  check("REQ-79: the chest has 144 cells", CHEST_COLS === 12 && CHEST_ROWS === 12 && CHEST_CELLS === 144 && chest.length === 144);
  check("REQ-79: a new chest is empty", chest.every((cell) => cell === null));
}

// REQ-79: moveStack tops up a matching stack in the other grid before filling an empty cell.
{
  const chest = createChest();
  chest[0] = { item: LOOT_ITEM, count: 5 };
  const bag = createInventory().bag;
  bag[3] = { item: LOOT_ITEM, count: 2 };
  check("REQ-79: the move tops up the matching stack", moveStack(chest, 0, bag));
  check("REQ-79: the matching stack now holds both", bag[3]?.count === 7, `count ${bag[3]?.count}`);
  check("REQ-79: the chest cell is now empty", chest[0] === null);
}

// REQ-79: with no matching stack, moveStack fills the first empty cell.
{
  const chest = createChest();
  chest[5] = { item: itemDef("sword"), count: 1 };
  const bag = createInventory().bag;
  bag[0] = { item: itemDef("bow"), count: 1 };
  check("REQ-79: the move fills the first empty cell", moveStack(chest, 5, bag) && bag[1]?.item.id === "sword");
  check("REQ-79: the source cell is now empty", chest[5] === null);
}

// REQ-79: a stack that only partly fits (tops up its one matching stack, and the bag has no empty cell left)
// moves what fits, and the rest stays where it was.
{
  const chest = createChest();
  chest[0] = { item: LOOT_ITEM, count: 5 };
  const bag = createInventory().bag;
  bag[0] = { item: LOOT_ITEM, count: 98 };
  for (let i = 1; i < BAG_CELLS; i++) {
    bag[i] = { item: itemDef("sword"), count: 1 };
  }
  check("REQ-79: a partial fit still moves", moveStack(chest, 0, bag));
  check("REQ-79: the target stack tops out at the limit", bag[0]?.count === 100, `count ${bag[0]?.count}`);
  check("REQ-79: the rest stays in the source cell", chest[0]?.count === 3, `count ${chest[0]?.count}`);
}

// REQ-79: when the other grid is completely full, nothing moves (the chest page then shows "No room").
{
  const chest = createChest();
  chest[0] = { item: itemDef("sword"), count: 1 };
  const bag = createInventory().bag;
  for (let i = 0; i < BAG_CELLS; i++) {
    bag[i] = { item: itemDef("bow"), count: 1 };
  }
  check("REQ-79: a full target grid takes nothing", !moveStack(chest, 0, bag));
  check("REQ-79: the source cell is unchanged", chest[0]?.item.id === "sword" && chest[0]?.count === 1);
}

// REQ-79: an empty source cell does nothing.
{
  const chest = createChest();
  const bag = createInventory().bag;
  check("REQ-79: moving an empty cell does nothing", !moveStack(chest, 0, bag));
}

// Menu toggle: pressing the menu action opens it, and pressing it again closes it (REQ-27).
{
  let open = nextMenuOpen(false, true, false);
  check("a press opens the menu", open === true);
  open = nextMenuOpen(open, false, true);
  open = nextMenuOpen(open, true, false);
  check("a second press closes the menu", open === false);
}

// Holding the menu action does not flicker the menu open and shut every frame.
{
  let open = false;
  let wasDown = false;
  const frames = [true, true, true, true];
  for (const down of frames) {
    open = nextMenuOpen(open, down, wasDown);
    wasDown = down;
  }
  check("holding the menu action opens it once and leaves it open", open === true, `open ${open}`);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All inventory checks passed");
