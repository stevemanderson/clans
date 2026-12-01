# PRD: Shop 02: Shopkeeper and shop page

Status: completed. 2026-12-01

### Problem
Gold and prices exist (slice 01), but there is nowhere to trade.

### Goal
A shopkeeper stands in the Academy. A player who uses it opens a shop page and buys and sells items against the gold on both sides, while the rest of the group waits.

### Users & Roles
- **Players:** sell loot and buy items, one player at a time.
- **Designer (Steve):** places the shopkeeper and sets its starting gold and stock in config.

### Product Fit
Slice 02 of `shop.md`. It reuses the chest page's two-grid layout and the inventory page's submenu.

### User Journeys Affected
Adds the shop step to **Academy and Trials: the core loop** (see the series flowchart).

```mermaid
stateDiagram-v2
    [*] --> Browsing: confirm next to the shopkeeper
    Browsing --> Submenu: confirm on a filled cell
    Submenu --> Browsing: pick an option (trade or refusal shown)
    Submenu --> Browsing: cancel
    Browsing --> [*]: cancel
```

### Scope
**In scope:**
- A shopkeeper tile in the Academy's main hall, outside the dorm rooms and clear of the ready area. It blocks movement, and it is drawn as a placeholder figure.
- A fixture of kind `shop` with no owner: any whelp next to it can use it.
- A shop record outside the scene, holding the shopkeeper's gold and stock grid. It starts from config and rides through scene init data like the completed set.
- The shop page: the shopkeeper's grid on the left (6 by 6 by default, from config) and the bag on the right, one cursor across both, as on the chest page. The keyboard device can click a cell.
- Above the grids: "Your gold: N" and "Shopkeeper: N".
- A detail line for the selected cell: the item's name, its attributes (for a weapon, from `itemGearLines`) and "Costs N" or "Sells for N".
- Confirm opens a submenu like the inventory page's. In the shopkeeper's grid: "Buy one", and "Buy stack" when the stack holds more than one. In the bag: "Sell one" and "Sell stack" in the same way.
- A refused trade shows its reason on the detail line: "Not enough gold", "No room in bag" or "Shopkeeper can't pay".

**Out of scope:**
- Tabs and categories.
- Restocking (slice 03).
- Selling equipped items or chest items.
- Choosing a quantity between one and the whole stack.

### Requirements
- **REQ-104** The Academy has a shopkeeper, placed in the Academy config. Any whelp's confirm input next to it opens the shop page for that player.
- **REQ-105** The shop page shows the shopkeeper's grid on the left and the player's bag on the right, with one cursor across both. The player's gold and the shopkeeper's gold are shown. The selected cell shows its item's name, its attributes, and its price: what it costs in the shopkeeper's grid, or what it sells for in the bag.
- **REQ-106** Confirm on an item opens a submenu: "Buy one" and "Buy stack" in the shopkeeper's grid, and "Sell one" and "Sell stack" in the bag. A buy needs the gold and room in the bag. A sell needs the shopkeeper's gold. A refused trade changes nothing and says why.
- **REQ-107** The shopkeeper has finite stock and finite gold, starting from config. A buy moves items and gold one way, and a sell moves them back. An item sold to the shopkeeper joins its stock.
- **REQ-108** One player uses the shop at a time. The shop page freezes play like the chest page, and only the device that opened it drives it.

### Edge Cases & Constraints
- **All or nothing:** "Buy stack" buys the whole stack or nothing. It is refused if the player can't afford all of it or the bag can't hold all of it. "Sell stack" is the same against the shopkeeper's gold.
- **A stack that partly fits the bag** is refused for "Buy stack". "Buy one" still works while one fits.
- **The shopkeeper's grid is full:** a sell first tops up a matching stack, then takes the first empty cell. If neither is possible, it is refused with "Shopkeeper has no room".
- **Last of a stack:** buying or selling the last item empties the cell, and the cursor stays on it.
- **One page at a time:** while the shop page is open, no device can open the pause menu, a chest or the shop. Two whelps pressing confirm next to the shopkeeper in the same frame: the first in the player loop opens it, as with chests.
- **Prices stay fixed:** buying and selling at these prices could loop gold, but buying costs twice what selling pays, so it can't.
- **State:** `buy()` and `sell()` are plain functions over the member, the shop record and a cell, with unit tests for every refusal.

### Acceptance Criteria Per Requirement
- **REQ-104:** Walk any whelp next to the shopkeeper and press confirm: the shop page opens for that player. Player 2 does the same: it opens for player 2.
- **REQ-105:** Move the cursor across both grids: the detail line shows the name, attributes and "Costs N" on the left, and "Sells for N" on the right. Both gold labels show.
- **REQ-106:** Buy one sword with enough gold: the gold goes down, a sword appears in the bag, and the shopkeeper's count drops. With too little gold: "Not enough gold" shows, and nothing changes. Sell a stack of scales: both gold labels change, and the stack moves to the shopkeeper's grid. Unit tests cover each refusal.
- **REQ-107:** Buy the shopkeeper's last sword: its cell empties. Sell it back: it reappears in the shopkeeper's grid. Return from a Trial: the shopkeeper's gold and stock are as they were left.
- **REQ-108:** While player 1 has the shop open, player 2's whelp can't move and player 2's menu press does nothing. Player 1 cancels: play resumes.

### Open Questions
- **Starting values:** the shopkeeper starts with 200 gold, one sword, one pike and one bow (placeholders).
- **Freezing play** matches the chest page for now (agreed 2026-12-01). Letting the others keep walking can come later.

### Where to start
- `src/entities/ChestPage.ts`: the two-grid page with one cursor. Copy it or share its grid drawer (`src/entities/CellGrid.ts`) for the shop page.
- `src/entities/InventoryPage.ts:48` (submenu) and `src/config/items.ts:16` `ItemOption`: the submenu model for buy and sell.
- `src/state/inventory.ts:84` `addToCells()` and `:91` `moveStack()`: the stacking rules a trade reuses.
- `src/config/academy.ts:96` `ACADEMY_OBSTACLES`: add the shopkeeper tile, and a new obstacle kind in `src/config/training-ground.ts` and `src/entities/Obstacles.ts`. `src/state/maps.ts` checks that it has an open tile next to it.
- `src/state/fixtures.ts:8` `interface Fixture` and `:57` `ownsFixture()`: add the `shop` kind, open to every whelp.
- `src/scenes/AcademyScene.ts:443` `updateChest()`, `:454` `openChest()`, `:461` `closeChest()` and `:657` `useFixture()`: the model for opening, freezing and closing the shop page. `:145` `completed` shows how the shop record rides through scene init data.
