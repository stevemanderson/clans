# Shop 02: Shopkeeper and shop page — 2026-12-01

**What was built:** A shopkeeper stands in the Academy's main hall at (11, 3), drawn as a placeholder figure, and blocks movement. Any whelp's confirm input next to it opens the shop page for that player. The page shows the shopkeeper's 6 by 6 grid on the left, the player's bag on the right, one cursor across both, and "Your gold: N   Shopkeeper: N" above them. Under the grids are three lines: the item's name, its attributes, and "Costs N gold" or "Sells for N gold" (a refused trade replaces the price). Confirm opens a submenu: Buy one and Buy stack on the left, Sell one and Sell stack on the right (the stack option only when the stack holds more than one). Play freezes, only the opener's device drives the page, and no pause menu or chest can open over it.

**Key decisions:**
- **The shop is a record outside the scene** (`Shop` in `src/state/shop.ts`: `gold` and a `stock` cell grid), created by `createShop()` from `src/config/shop.ts` and carried through scene init data beside `completed` and `seen`. `startTrial` and `returnToAcademy` pass it on, so a Trial doesn't reset it. The lobby doesn't pass one, so a new game gets a fresh shop.
- **`buy()` and `sell()` are pure and all-or-nothing.** Each takes the member, the shop, a cell and `"one" | "stack"`, and returns `null` or a refusal string (`"Not enough gold"`, `"No room in bag"`, `"Shopkeeper can't pay"`, `"Shopkeeper has no room"`). A refusal changes nothing: room is checked on a copy of the target grid (`roomFor`), so the grids are only touched once every check has passed. Gold is checked before room.
- **A trade moves gold by the whole amount.** A stack pays or costs `price * count`, not a per-item rounding of the stack, so selling a stack of three 2-gold scales pays 3, as selling them one by one does.
- **The shopkeeper is a fixture with `owner: null`.** `ownsFixture` is true for a null owner, so `useFixture` needed no new branch for it. The Academy map names the tile in `MapDef.shopkeeper`, and the same tile is a `shopkeeper` obstacle so it blocks movement. `validateMap` checks that the two agree, that the tile is in the map, in no dorm and not in the ready area, and has an open tile next to it.
- **One page at a time is `pageOpen()`**, which is true while the pause menu, a chest or the shop is open. The pause menu's open check, the chest's and the shop's all use it, so two whelps pressing confirm in one frame can't open two pages (the first in the player loop wins).
- **The shop page copies the chest page's layout and sizing.** `chestPageHeightEm` and `chestPageFontPx` took a `textLines` argument (default 1) so the shop's gold line and three detail lines count towards the fit. The submenu is the inventory page's, drawn to the right of the cell or to its left when it would run off the screen (the bag's right edge).
- **The page reads the member, not a copy of its gold.** `ShopContext` holds the party member and the shop, so both golds are live. This is the live link that the Shop 01 learnings said a gold-changing page needs.
- **A button held from the last scene is not a press (fixed here, found in play).** After a Trial, the group's whelps start on their dorm spawn tiles, each beside its own chest. `InputActions` found presses by comparing with the buttons held last frame, and a new scene has no last frame, so the confirm that dismissed the results screen counted again and opened the chest. `newPresses(down, last, firstFrame)` in `src/state/menu.ts` gives no presses on a scene's first frame. A key or button still held then counts only after it is let go and pressed again. This covers the bed, the shop and the pause menu too. A held keyboard key may still repeat into a press after about half a second, since a new Phaser `Key` starts with `isDown` false; that isn't covered.

**Patterns introduced:**
- `src/config/shop.ts` (`SHOP_COLS`, `SHOP_ROWS`, `SHOP_START_GOLD`, `SHOP_START_STOCK`), `src/state/shop.ts`, `src/entities/ShopPage.ts`.
- `validateShopConfig()` at scene start, and `validateShopkeeper()` in `src/state/maps.ts`.

**Files changed:**
- `src/config/shop.ts` (new), `src/config/academy.ts`, `src/config/maps.ts`, `src/config/training-ground.ts` (obstacle kind)
- `src/state/shop.ts` (new), `src/state/fixtures.ts`, `src/state/maps.ts`, `src/state/chestLayout.ts`
- `src/entities/ShopPage.ts` (new), `src/entities/Obstacles.ts` (the figure), `src/scenes/AcademyScene.ts` (init data, fixture, `pageOpen`, `updateShop`)
- `src/input/InputActions.ts` and `src/state/menu.ts` (`newPresses`), with a check in `tests/controls.test.ts`
- `tests/shop.test.ts` (new), `tests/fixtures.test.ts`, `tests/maps.test.ts`, `tests/chest-layout.test.ts`, `package.json` (test list)

**Links:** [PRD Shop 02](../../docs/prds/completed/shop-02-shopkeeper.md), [Shop series](../../docs/prds/completed/shop.md), [Shop 01: Gold and prices](2026-12-01-shop-01-gold-and-prices.md), [Academy and Trials 05: chest](../../docs/prds/completed/academy-and-trials-05-chest.md)
