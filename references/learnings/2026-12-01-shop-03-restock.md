# Shop 03: Restock after a Trial — 2026-12-01

**What was built:** Each Trial can set a `shopRestock` in `config/trials.ts`: `gold` and a list of `items` (item ids with counts, as `rewardItems` are). Every time the group completes that Trial, the shopkeeper gains the gold and the items, topping up matching stacks first and then filling empty cells. The results screen adds "The shop has new stock" when the restock added anything. A failed Trial, or a Trial with no restock, changes nothing. Placeholders: the training ground adds 50 gold and a sword, and the brute's den adds 150 gold and a pike.

**Key decisions:**
- **Every completion restocks, the first one included and every repeat after it.** This is the opposite of reward items, which go out only on the first completion. The shopkeeper's gold only keeps up if a repeat run pays into it. `completeTrial` calls `restockShop` next to `giveTrialRewards`, which is why the two rules sit side by side there.
- **The shop is restocked when the Trial completes, not on the way home.** The results screen shows between the two, and nothing can use the shop in a Trial, so the group finds the same shop either way. The same `Shop` object rides back through `returnToAcademy`'s init data, so the restock was already part of it. This also let the results screen say it from the same call.
- **`restockShop(shop, restock)` returns whether the shop gained anything.** Gold above 0 counts, and so does any item that landed in the grid. Items that don't fit are lost and the gold is still added. Only gold of 0 with every item lost, or no restock at all, returns false, so the results screen stays quiet.
- **A restock is checked at startup like a reward.** `validateTrial` requires whole-number gold of 0 or more, items that exist, and counts of 1 or more. `validateTrials` already puts the Trial's id in every error, so a bad restock names the Trial.
- **`ShopRestock` reuses `TrialReward` for its items**, so a Trial lists reward items and restock items the same way.
- **The results line is its own row on the panel**, not part of a player's items line, since the restock is the group's and not one player's. `RunSummary.shopLine` is empty unless the Trial completed and the restock added something, and the screen hides an empty line and leaves out its gap, as it does the items lines.
- **The Shop series is complete.** Its overview moved to `docs/prds/completed/` with the three slices.

**Patterns introduced:**
- `ShopRestock` and `TrialDef.shopRestock` in `src/config/trials.ts`; `restockShop` in `src/state/shop.ts`; `SHOP_RESTOCK_TEXT` and `RunSummary.shopLine` in `src/state/trialRun.ts`.

**Files changed:**
- `src/config/trials.ts`, `src/state/trials.ts`, `src/state/shop.ts`, `src/state/trialRun.ts`
- `src/entities/ResultsScreen.ts` (the new row), `src/scenes/AcademyScene.ts` (`completeTrial`, `showResults`)
- `tests/shop.test.ts` (topping up, a full grid, an empty restock), `tests/trials.test.ts` (the startup checks), `tests/trial-run.test.ts` (the results line)
- The Shop 01 and 02 learnings entries' links to the series overview, which moved

**Links:** [PRD Shop 03](../../docs/prds/completed/shop-03-restock.md), [Shop series](../../docs/prds/completed/shop.md), [Shop 02: Shopkeeper and shop page](2026-12-01-shop-02-shopkeeper.md), [Academy and Trials 13: Reward items](2026-12-01-academy-and-trials-13-reward-items.md)
