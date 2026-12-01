# PRD: Shop 03: Restock after a Trial

Status: completed. 2026-12-01

### Problem
The shopkeeper's gold and stock are finite (slice 02). Once players have sold enough, the shopkeeper runs out of gold, and nothing new ever comes in.

### Goal
After each completed Trial, the shopkeeper gains gold and new items, set per Trial in config.

### Users & Roles
- **Players:** find more gold and new items in the shop after a Trial.
- **Designer (Steve):** sets each Trial's restock in the Trial table.

### Product Fit
Slice 03 of `shop.md`. It ties the shop to the Trial loop, so harder Trials can stock better items.

### User Journeys Affected
Adds the restock step between a completed Trial and the return to the Academy (see the series flowchart).

### Scope
**In scope:**
- An optional `shopRestock` on each Trial in `config/trials.ts`: `gold` (a whole number of 0 or more) and `items` (item ids with counts, like `rewardItems`). It is checked at startup, and an unknown item fails with the Trial's name.
- Each completed run of that Trial adds the gold and items to the shop record when the group returns to the Academy. Items top up matching stacks first, then fill empty cells.
- The results screen says "The shop has new stock" when the restock added anything.

**Out of scope:**
- A restock after a failed Trial.
- Prices that change with stock.
- Removing items from the shop over time.

### Requirements
- **REQ-109** Each Trial can set a shop restock in config: an amount of gold and a list of items. Each time the group completes that Trial, the shopkeeper gains them.

### Edge Cases & Constraints
- **Every completion counts,** not only the first, unlike reward items (Academy and Trials 13). This is what keeps the shopkeeper's gold from running dry.
- **The shopkeeper's grid is full:** items that don't fit are lost, and the restock still adds its gold.
- **A Trial with no restock** changes nothing in the shop.
- **State:** `restockShop(shop, restock)` is a plain function, with unit tests for topping up, a full grid and an empty restock.

### Acceptance Criteria Per Requirement
- **REQ-109:** Complete the first sample Trial: back in the Academy, the shopkeeper's gold has risen by its restock gold, and its items are in the shopkeeper's grid. Complete it again: it rises again. Fail a Trial: nothing changes. Give a restock an unknown item id: the game fails at startup and names the Trial.

### Open Questions
- **Restock values:** placeholders. Suggested: the training ground adds 50 gold and a sword, and the brute's den adds 150 gold and a pike.

### Where to start
- `src/config/trials.ts:16` `TrialReward` and `:24` `TrialDef`: add `shopRestock`, reusing `TrialReward` for its items.
- `src/state/trials.ts:68` `validateTrials()`: check the restock items as the reward items are checked.
- `src/scenes/AcademyScene.ts:590` `completeTrial()`: next to `giveTrialRewards()`, apply the restock to the shop record (slice 02).
- `src/state/rewards.ts:23` `giveTrialRewards()`: the model for a pure function over the party, with its tests.
