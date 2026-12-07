// Checks for Trial reward items (Academy and Trials 13, REQ-91): bag, chest, dropped, a partial fit, a repeat run,
// and the results screen's items lines. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { BAG_CELLS, CHEST_CELLS, itemDef } from "../src/config/items";
import { HAND_TRIALS, TRIALS } from "../src/config/trials";
import { addItem, addToCells } from "../src/state/inventory";
import { createParty, Party } from "../src/state/party";
import { giveTrialRewards, rewardLine } from "../src/state/rewards";
import { runSummary } from "../src/state/trialRun";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const SCALE = itemDef("whelp-scale");
const PIKE = itemDef("pike");
const SWORD = itemDef("sword");

// How many of an item a cell grid holds.
function countIn(grid: readonly ({ item: { id: string }; count: number } | null)[], id: string): number {
  return grid.reduce((sum, s) => sum + (s && s.item.id === id ? s.count : 0), 0);
}

// Fills every empty cell of a grid with one sword each, so no cell has room for anything else.
function fill(grid: ({ item: typeof SWORD; count: number } | null)[]): void {
  addToCells(grid, SWORD, grid.length);
}

function party(n: number): Party {
  return createParty(Array.from({ length: n }, (_, i) => `pad:${i}`));
}

// The shipped table gives something for each Trial.
check("every Trial has at least one reward item", HAND_TRIALS.every((t) => t.rewardItems.length > 0));

// First completion: every player gets every reward, into the bag.
{
  const p = party(2);
  const scalesBefore = p.map((m) => countIn(m.inventory.bag, "whelp-scale"));
  const grants = giveTrialRewards(p, [{ item: "pike", count: 1 }, { item: "whelp-scale", count: 5 }], true);
  check("one list per player", grants.length === 2);
  for (let i = 0; i < 2; i++) {
    check(`player ${i + 1}'s bag holds the pike`, countIn(p[i].inventory.bag, "pike") === 1);
    check(`player ${i + 1}'s bag holds 5 more scales`, countIn(p[i].inventory.bag, "whelp-scale") === scalesBefore[i] + 5);
    check(
      `player ${i + 1}'s list says bag for both`,
      grants[i].length === 2 && grants[i].every((g) => g.place === "bag"),
      JSON.stringify(grants[i].map((g) => [g.item.id, g.count, g.place])),
    );
  }
  check("the items line lists both, with the place", rewardLine(grants[0]) === "Items: Pike (bag), Whelp scale x5 (bag)", rewardLine(grants[0]));
}

// A full bag: the reward goes to the chest.
{
  const p = party(1);
  fill(p[0].inventory.bag);
  const grants = giveTrialRewards(p, [{ item: "pike", count: 1 }], true);
  check("a full bag sends the pike to the chest", countIn(p[0].chest, "pike") === 1 && countIn(p[0].inventory.bag, "pike") === 0);
  check("the list says chest", grants[0].length === 1 && grants[0][0].place === "chest");
  check("the items line says chest", rewardLine(grants[0]) === "Items: Pike (chest)", rewardLine(grants[0]));
}

// Bag and chest both full: the reward is dropped, and the list says so.
{
  const p = party(1);
  fill(p[0].inventory.bag);
  fill(p[0].chest);
  const grants = giveTrialRewards(p, [{ item: "pike", count: 1 }], true);
  check("a full bag and chest drop the pike", countIn(p[0].chest, "pike") === 0 && countIn(p[0].inventory.bag, "pike") === 0);
  check("the items line says dropped", rewardLine(grants[0]) === "Items: Pike (dropped)", rewardLine(grants[0]));
}

// A partial fit: what fits in the bag, then the chest, then the rest dropped, each part listed.
{
  const p = party(1);
  const m = p[0];
  // Every bag cell full except one, which holds 98 scales: room for 2 more.
  m.inventory.bag.fill(null);
  fill(m.inventory.bag);
  m.inventory.bag[0] = { item: SCALE, count: 98 };
  // Every chest cell full except one, which holds 95 scales: room for 5 more.
  fill(m.chest);
  m.chest[0] = { item: SCALE, count: 95 };
  const grants = giveTrialRewards(p, [{ item: "whelp-scale", count: 10 }], true);
  const parts = grants[0].map((g) => `${g.place}:${g.count}`).join(",");
  check("10 scales split 2 bag, 5 chest, 3 dropped", parts === "bag:2,chest:5,dropped:3", parts);
  check("the bag stack is now full", m.inventory.bag[0]?.count === 100);
  check("the chest stack is now full", m.chest[0]?.count === 100);
  check(
    "the items line lists each part",
    rewardLine(grants[0]) === "Items: Whelp scale x2 (bag), Whelp scale x5 (chest), Whelp scale x3 (dropped)",
    rewardLine(grants[0]),
  );
}

// Two rewards of the same item that land in the same place are listed once, with their total.
{
  const p = party(1);
  const grants = giveTrialRewards(p, [{ item: "whelp-scale", count: 5 }, { item: "whelp-scale", count: 3 }], true);
  check("two scale rewards list as one bag part", rewardLine(grants[0]) === "Items: Whelp scale x8 (bag)", rewardLine(grants[0]));
}

// A repeat run gives nothing and changes nothing.
{
  const p = party(2);
  const before = JSON.stringify(p.map((m) => [m.inventory.bag, m.chest]));
  const grants = giveTrialRewards(p, [{ item: "pike", count: 1 }], false);
  check("a repeat run gives no items", grants.length === 2 && grants.every((g) => g.length === 0));
  check("a repeat run leaves bags and chests unchanged", JSON.stringify(p.map((m) => [m.inventory.bag, m.chest])) === before);
  const summary = runSummary("Training ground", "complete", 30, [10, 0], grants);
  check("a repeat run's results screen shows no items line", summary.items.every((l) => l === ""), JSON.stringify(summary.items));
}

// The results screen lists each player's items; a failure shows none.
{
  const p = party(2);
  const grants = giveTrialRewards(p, [{ item: "whelp-scale", count: 5 }], true);
  const done = runSummary("Training ground", "complete", 30, [10, 0], grants);
  check(
    "the results screen lists each player's items",
    done.items.length === 2 && done.items.every((l) => l === "Items: Whelp scale x5 (bag)"),
    JSON.stringify(done.items),
  );
  const failed = runSummary("Training ground", "failed", 30, [10, 0], grants);
  check("the failure screen shows no items line", failed.items.every((l) => l === ""));
  check("a summary given no rewards shows no items line", runSummary("T", "complete", 1, [0]).items[0] === "");
}

// Sanity on the grid sizes the fills rely on.
check("fill() leaves no empty bag cell", (() => { const p = party(1); fill(p[0].inventory.bag); return p[0].inventory.bag.every((c) => c !== null) && p[0].inventory.bag.length === BAG_CELLS; })());
check("fill() leaves no empty chest cell", (() => { const p = party(1); fill(p[0].chest); return p[0].chest.every((c) => c !== null) && p[0].chest.length === CHEST_CELLS; })());
check("addItem into a full bag returns the whole count", (() => { const p = party(1); fill(p[0].inventory.bag); return addItem(p[0].inventory, PIKE, 1) === 1; })());

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All reward checks passed.");
