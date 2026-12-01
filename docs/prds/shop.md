# PRD: Shop

Status: draft. 2026-12-01

### Problem
Trials drop loot and give reward items, but an item a player doesn't want has no use. It sits in the bag or the chest. Nothing in the game turns loot into anything else, so there is no reason to pick up a second sword.

### Goal
A shopkeeper in the Academy buys loot from the players and sells them items, for gold. Each player keeps their own gold. The shopkeeper has finite gold and stock, and both grow after each completed Trial, so selling and buying become part of the loop between Trials.

### Users & Roles
- **Players:** sell loot they don't need and buy items they want, one player at a time.
- **Designer (Steve):** sets every item's price, the shopkeeper's starting gold and stock, and what each Trial adds to the shop, all in config.

### Product Fit
Adds the first Academy feature beyond the dorm rooms and the front door, which the Academy and Trials overview left for later. It gives loot a value and a reason to come home between Trials. "Gold" is a working name, to be renamed later.

### User Journeys Affected
Adds a shop step to **Academy and Trials: the core loop**.

```mermaid
flowchart LR
    hub[Academy] -- confirm next to the shopkeeper --> shop[Shop page: shopkeeper grid and bag]
    shop -- confirm on a shopkeeper item --> buy[Buy one or the stack]
    shop -- confirm on a bag item --> sell[Sell one or the stack]
    buy --> shop
    sell --> shop
    shop -- cancel --> hub
    hub -- front door --> trial[Trial]
    trial -- completed --> restock[Shopkeeper gains gold and items]
    restock --> hub
```

### Scope
**In scope (the series):**
- A price on every item, and gold on each player.
- A shopkeeper in the Academy, and a shop page with the shopkeeper's grid on the left and the player's bag on the right.
- Buying and selling, one item or the whole stack, against the gold on both sides.
- Finite shopkeeper stock and gold. Items players sell join the stock and can be bought back.
- A restock after each completed Trial: gold and new items, set per Trial in config.

**Out of scope (later work):**
- Tabs or categories on the shop page.
- More than one shop, or shops outside the Academy.
- Gold as a Trial reward or a monster drop.
- Selling equipped items or items in the chest.
- Save and load. Gold and the shop's stock live in memory, as everything else does.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. Requirement IDs continue from the last ones used (REQ-101).

| # | PRD | Adds |
|---|---|---|
| 01 | [Gold and prices](completed/shop-01-gold-and-prices.md) | A buy price on every item, a sell price of half, and each player's gold shown on the inventory page |
| 02 | [Shopkeeper and shop page](completed/shop-02-shopkeeper.md) | The shopkeeper in the Academy, the two-grid shop page, buying and selling, one player at a time |
| 03 | [Restock after a Trial](shop-03-restock.md) | Each completed Trial adds gold and items to the shopkeeper, from that Trial's config |

### Requirements

**Slice 01: Gold and prices**
- **REQ-102** Every item has a buy price in config, checked at startup. An item sells for half its buy price, rounded down.
- **REQ-103** Each player has their own gold, starting at 0 and held in the party record. The inventory page shows it.

**Slice 02: Shopkeeper and shop page**
- **REQ-104** The Academy has a shopkeeper, placed in the Academy config. Any whelp's confirm input next to it opens the shop page for that player.
- **REQ-105** The shop page shows the shopkeeper's grid on the left and the player's bag on the right, with one cursor across both. The player's gold and the shopkeeper's gold are shown. The selected cell shows its item's name, its attributes, and its price: what it costs in the shopkeeper's grid, or what it sells for in the bag.
- **REQ-106** Confirm on an item opens a submenu: "Buy one" and "Buy stack" in the shopkeeper's grid, and "Sell one" and "Sell stack" in the bag. A buy needs the gold and room in the bag. A sell needs the shopkeeper's gold. A refused trade changes nothing and says why.
- **REQ-107** The shopkeeper has finite stock and finite gold, starting from config. A buy moves items and gold one way, and a sell moves them back. An item sold to the shopkeeper joins its stock.
- **REQ-108** One player uses the shop at a time. The shop page freezes play like the chest page, and only the device that opened it drives it.

**Slice 03: Restock after a Trial**
- **REQ-109** Each Trial can set a shop restock in config: an amount of gold and a list of items. Each time the group completes that Trial, the shopkeeper gains them.

### Edge Cases & Constraints
- **The shop's state outlives the scene,** as the party does. The shopkeeper's gold and stock ride from scene to scene in the same way.
- **State:** prices, trades and the restock are plain functions over plain records, testable without Phaser (stack decision).
- **Screen size:** the shop page fits the shopkeeper's grid and the 6 by 6 bag on a 1280 by 720 window, as the chest page does.

### Acceptance Criteria Per Requirement
Each slice's PRD states the criteria for its own requirements. The series is done when slice 03 is merged and a player can complete a Trial, sell its loot to the shopkeeper, buy an item with the gold, and see the shopkeeper's stock grow after the next completed Trial.

### Open Questions
- **Prices and starting values** are placeholders for playtesting: every item's price, the shopkeeper's starting gold and stock, and each Trial's restock.
- **The currency's name:** "gold" for now.
