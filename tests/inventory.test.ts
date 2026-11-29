// Checks for the loot, inventory and pause menu rules (PRD 09): the drop, stacking, the empty state and the menu toggle.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { LOOT_ITEM, LOOT_PER_DEFEAT } from "../src/config/loot";
import { addItem, createInventory, EMPTY_INVENTORY_TEXT, inventoryLines } from "../src/state/inventory";
import { nextMenuOpen } from "../src/state/menu";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const OTHER_ITEM = { id: "other-item", name: "Other item" };

// Empty state: a new inventory shows the empty text, not a blank list (REQ-27 edge cases).
{
  const inv = createInventory();
  const lines = inventoryLines(inv);
  check("an empty inventory shows the empty-state text", lines.length === 1 && lines[0] === EMPTY_INVENTORY_TEXT, `lines ${JSON.stringify(lines)}`);
  check("the empty-state text reads No items yet", EMPTY_INVENTORY_TEXT === "No items yet", `text "${EMPTY_INVENTORY_TEXT}"`);
}

// Drop: one defeat adds the loot item with a count of one (REQ-26).
{
  const inv = createInventory();
  addItem(inv, LOOT_ITEM, LOOT_PER_DEFEAT);
  check("one defeat adds one loot item", inv.length === 1 && inv[0].count === 1, `count ${inv[0]?.count}`);
  check("the loot line shows the name and count", inventoryLines(inv)[0] === `${LOOT_ITEM.name}  x1`, `line "${inventoryLines(inv)[0]}"`);
}

// Stacking: the same item adds to its count, not a new row (PRD 09 edge cases).
{
  const inv = createInventory();
  for (let i = 0; i < 3; i++) {
    addItem(inv, LOOT_ITEM, LOOT_PER_DEFEAT);
  }
  check("repeat defeats stack into one row", inv.length === 1, `rows ${inv.length}`);
  check("the count goes up by one with each defeat", inv[0].count === 3, `count ${inv[0].count}`);
  check("the stacked line shows the new count", inventoryLines(inv)[0] === `${LOOT_ITEM.name}  x3`, `line "${inventoryLines(inv)[0]}"`);
}

// Different items get their own rows, in the order they were first gained.
{
  const inv = createInventory();
  addItem(inv, LOOT_ITEM, 1);
  addItem(inv, OTHER_ITEM, 1);
  addItem(inv, LOOT_ITEM, 1);
  const lines = inventoryLines(inv);
  check(
    "two items give two rows in the order first gained",
    lines.length === 2 && lines[0] === `${LOOT_ITEM.name}  x2` && lines[1] === `${OTHER_ITEM.name}  x1`,
    `lines ${JSON.stringify(lines)}`,
  );
}

// A count below one changes nothing.
{
  const inv = createInventory();
  addItem(inv, LOOT_ITEM, 0);
  check("a zero count adds nothing", inv.length === 0);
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
