// Checks for the bag and the loot rules (PRD 09, PRD 16): stacking into cells, the stack limit, a full bag, and the menu toggle.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { BAG_CELLS, itemDef } from "../src/config/items";
import { LOOT_ITEM, LOOT_PER_DEFEAT } from "../src/config/loot";
import { addItem, createInventory } from "../src/state/inventory";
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
