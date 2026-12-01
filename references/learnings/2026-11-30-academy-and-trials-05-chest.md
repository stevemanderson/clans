# Academy and Trials 05: Chest — 2026-11-30

**What was built:** Each dorm room has a chest (`src/config/academy.ts`, `DormRoom.chest`), a second fixture kind alongside the bed, reusing the same adjacency and ownership rules (`src/state/fixtures.ts`). Using your own chest (the confirm input) opens a full-screen chest page (`src/entities/ChestPage.ts`): your 12 by 12 chest grid and your 6 by 6 bag side by side, one cursor moving across both. Confirm on a filled cell moves the whole stack to the other grid, topping up a matching stack first and then the first empty cell; whatever doesn't fit stays put, and the detail line reads "No room" when nothing moved at all. The chest page freezes play and takes one device's input, the same rule as the pause menu; only one of the two can be open at once.

**Key decisions:**
- The move rule, `moveStack()` in `src/state/inventory.ts`, sits beside `addItem()` and shares its stacking loop (`addToGrid()`, extracted from `addItem()`'s old body): top up matching stacks first, in cell order, then fill the first empty cell. `moveStack` returns whether anything moved at all, which is exactly the chest page's "No room" condition — a partial fit still returns true, since the PRD only wants the message when nothing fit anywhere.
- The chest lives on `PartyMember.chest` (`src/state/party.ts`), the same cell-grid shape as `Inventory.bag`, created by `createChest()` and starting empty — no save/load, matching the overview's scope. `Whelp` also carries a `chest` reference (mirroring `inventory`), so the scene reaches a player's chest as `p.whelp.chest`, the same pattern as `p.whelp.inventory`.
- The chest page is its own class, not a `MenuPage` added to the pause menu's tab row: it has no tabs and no submenu, so it owns its own backdrop, panel sizing and redraw loop directly, following `PauseMenu`'s layout math but without the tab row. `AcademyScene` gates it exactly like the pause menu (`updateChest()`, mirroring `updateMenu()`), and a chest already open blocks the pause menu's own opener-search, and vice versa, so the two page types can never both be open.
- Cell-grid geometry and drawing (`cellGridRects()`, `drawCellGrid()`, `positionCellLabels()`) moved out of `InventoryPage` into a shared `src/entities/CellGrid.ts`, used by both the inventory page's bag and the chest page's two grids, per the PRD's "Where to start" hint. The colour and cursor constants moved there too; `InventoryPage` kept its own copies of the fill/edge colours only where they are still used for the equipment slots and the submenu box.
- `state/maps.ts`'s bed startup check (`validateMapBeds`) generalised into `validateDormFixture(mapName, dorm, kind, tile, blocked, grid)`, called once for `"bed"` and once for `"chest"` from `validateMapFixtures()`, so both get the same "inside its own room" and "has an open tile next to it" checks with one error-message shape.

**Patterns introduced:**
- `src/entities/CellGrid.ts`: shared, Phaser-dependent cell-grid geometry and drawing, reused by any future page with a grid of bag-shaped cells.
- `ChestContext` (`src/entities/ChestPage.ts`): a mutable `{ chest, bag }` pair swapped by the scene on open, the same "lend mutable state in, swap it per opener" shape as `MenuContext`.
- `Fixture.kind` is now `"bed" | "chest"`; a third fixture kind extends the same union and the same `useFixture()` switch in `AcademyScene`, with no change to the adjacency or ownership rules themselves.

**Files changed:**
- `src/entities/ChestPage.ts` (new), `src/entities/CellGrid.ts` (new)
- `src/entities/InventoryPage.ts` (refactored to use `CellGrid.ts`)
- `src/state/inventory.ts` (`addToGrid()`, `moveStack()`, `createChest()`)
- `src/config/items.ts` (`CHEST_COLS`, `CHEST_ROWS`, `CHEST_CELLS`)
- `src/state/party.ts` (`PartyMember.chest`), `src/entities/Whelp.ts` (`chest` field)
- `src/config/academy.ts` (`DormRoom.chest`, `ACADEMY_DORMS`, `ACADEMY_OBSTACLES`)
- `src/config/training-ground.ts` (`ObstacleKind` gains `"chest"`), `src/entities/Obstacles.ts` (chest drawing)
- `src/state/fixtures.ts` (`Fixture.kind` gains `"chest"`)
- `src/state/maps.ts` (`validateDormFixture()`, `validateMapFixtures()`)
- `src/scenes/AcademyScene.ts` (`chestContext`, `chest`, `chestOwner`, `updateChest()`, `openChest()`, `closeChest()`, `useFixture()`)
- `tests/inventory.test.ts`, `tests/maps.test.ts`, `tests/fixtures.test.ts`

**Links:** [PRD: Academy and Trials 05](../../docs/prds/completed/academy-and-trials-05-chest.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
