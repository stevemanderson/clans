# Shop 01: Gold and prices — 2026-12-01

**What was built:** Every item has a buy price in `config/items.ts`, and sells for half of it, rounded down. A missing, negative or fractional price fails at startup and names the item. Each party member has their own gold, starting at 0. Under the bag grid, the inventory page now shows three lines: what the cursor is on, its sell price ("Sells for 1 gold each" for a stack, blank on an empty cell or slot), and the opener's gold. Nothing earns or spends gold yet: slice 02 does both.

**Key decisions:**
- **`price` is required on `ItemDef`**, so a new item without one fails the typecheck as well as the startup check. The startup check still runs, since tests and future data can build items that skip the type.
- **Price rules live in their own module, `src/state/prices.ts`**: `buyPrice`, `sellPrice(item, ratio = SELL_RATIO)` and `validatePrice`. `validateItems` calls `validatePrice` per item, as it calls `validateArmourItem`. Slice 02's shop reads the same two functions.
- **Gold sits on `PartyMember`, not on `Whelp` or `Inventory`**, like the chest. It lives in memory and outlives a scene restart with the same party.
- **The scene's `Player` has no link to its party member**, so `openMenu` reads the gold with `findMember(this.party, owner.device)` and copies it into `MenuContext.gold`. The number is a copy taken when the menu opens: a page that changes gold (the shop) must write it to the party member, not to the context.
- **The sell price gets its own line rather than joining the detail line.** The page width comes from the bag and slot columns, about 39 characters, and "Legs: Leather leggings · sells for 7 gold" ran past it. The detail text has no word wrap, and it is always three lines so the height measured at layout stays right.
- **Placeholder prices:** scale 2, sword 20, bow 30, pike 25, and for the Status effects 03 armour, wooden shield 15, frost shield 40, cap 10, vest 20, leggings 15, boots 12. They're for tuning in playtesting.

**Patterns introduced:**
- `SELL_RATIO` and `START_GOLD` in `src/config/items.ts`, beside the bag and chest sizes.
- `src/state/prices.ts` and `tests/prices.test.ts`.

**Files changed:**
- `src/config/items.ts`, `src/state/prices.ts` (new), `src/state/inventory.ts` (`validateItems`), `src/state/party.ts` (`gold`)
- `src/entities/MenuPage.ts` (`MenuContext.gold`), `src/entities/InventoryPage.ts` (gold line, sell price), `src/scenes/AcademyScene.ts` (`openMenu`, falling back to `START_GOLD`)
- `tests/prices.test.ts` (new), `tests/party.test.ts` (gold kept across a lookup), `tests/equipment.test.ts` and `tests/armour.test.ts` (test items get a price), `package.json` (test list)

**Links:** [PRD Shop 01](../../docs/prds/completed/shop-01-gold-and-prices.md), [Shop series](../../docs/prds/completed/shop.md), [Academy and Trials 01: party outlives the scene](2026-11-30-academy-and-trials-01-party-state.md), [Status effects 03](2026-12-01-status-effects-03-armour-resistances.md)
