# PRD: Shop 01: Gold and prices

Status: completed. 2026-12-01

### Problem
Items have no value, and players have no money. The shop (slice 02) needs both before it can trade.

### Goal
Every item has a buy price and a sell price, and each player has their own gold, shown on the inventory page.

### Users & Roles
- **Players:** see how much gold they have.
- **Designer (Steve):** sets every item's price in the item table.

### Product Fit
Slice 01 of `shop.md`. Nothing earns or spends gold yet. Slice 02 does both.

### User Journeys Affected
None changes yet. The inventory page shows one more line.

### Scope
**In scope:**
- A `price` on every item in `config/items.ts`, a whole number of 0 or more, checked at startup.
- A sell price of half the buy price, rounded down, from one config value (`SELL_RATIO = 0.5`).
- A `gold` value on each party member, starting at 0 from one config value.
- The player's gold on the inventory page, and the selected item's sell price in its detail line.

**Out of scope:**
- Earning or spending gold (slice 02), and gold on the HUD strip.

### Requirements
- **REQ-102** Every item has a buy price in config, checked at startup. An item sells for half its buy price, rounded down.
- **REQ-103** Each player has their own gold, starting at 0 and held in the party record. The inventory page shows it.

### Edge Cases & Constraints
- **A missing, negative or fractional price** fails at startup with an error naming the item, as `validateItems` does for other item errors.
- **An item priced 0 or 1** sells for 0. It can still be sold.
- **State:** `buyPrice(item)` and `sellPrice(item)` are plain functions with unit tests.

### Acceptance Criteria Per Requirement
- **REQ-102:** Remove an item's price in config: the game fails at startup and names the item. A unit test covers the sell price: 10 sells for 5, 7 for 3, 1 for 0.
- **REQ-103:** Open the inventory page: it shows "Gold: 0". A unit test sets a member's gold, restarts the scene with the same party and finds the gold kept.

### Open Questions
- **Prices:** placeholder values. Suggested: whelp scale 2, sword 20, bow 30, pike 25.

### Where to start
- `src/config/items.ts:38` `interface ItemDef` and `:46` `ITEMS`: add `price`. Put `SELL_RATIO` and `START_GOLD` beside the bag constants.
- `src/state/inventory.ts:177` `validateItems()`: check each price. Its tests are in `tests/inventory.test.ts`.
- `src/state/party.ts:10` `interface PartyMember` and `:22` `createPartyMember()`: add `gold`.
- `src/entities/InventoryPage.ts`: the detail line for the selected cell. Add the sell price and the gold line.
