# Chest detail panel — 2026-12-05
**What was built:** The chest page's detail block moved from under the chest grid to under the bag grid, and now shows the item's name and its stats (the same `itemGearLines` text the inventory page uses). The mouse moving over a cell puts the cursor there, so the block follows the mouse as well as the keys.

**Key decisions:**
- The block is fixed at four lines and as wide as the bag grid, so it never makes the layout jump. With the default 12 by 12 chest and 6 by 6 bag it fits in the empty space under the bag, so the panel did not grow. A test checks that every item's name and stats fit four lines even at a worst-case character width, because Phaser's `maxLines` cuts extra lines silently.
- Hover moves the cursor and never acts. It is applied only when the pointer enters a different cell, so a mouse left resting (or jittering inside one cell) cannot take the cursor back from the arrow keys. A click still moves the stack.
- The chest page got its own height and font-fit functions (`chestPageInnerEm`, `chestPageFitFontPx`). The shop page keeps the old ones untouched, since both pages shared them.
- The hover point is part of the menu input for every page, not a chest-only hack: later pages (the Bestiary grid, the inventory preview's try-on) take it from the same place.

**Patterns introduced:**
- `DeviceFrame.pointerHover` (`src/input/InputActions.ts`): the screen point of the mouse on a frame where it moved over the canvas, keyboard device only, else null. Pad and touch frames carry null.
- `MenuPresses.hover` (`src/state/menu.ts`): `menuPresses` reads it from the frame, with the field optional on its input so older callers compile. `mergePresses` in `PauseMenu.ts` keeps a hover from either set.
- `ChestContext.clan`: the opener's clan, set when the chest opens, so a weapon's Attack line includes the clan bonus as it does on the inventory page.

**Files changed:** `src/entities/ChestPage.ts` (detail block, `hover()`), `src/state/chestLayout.ts` (`CHEST_DETAIL_LINES`, `chestPageInnerEm`, `chestPageFitFontPx`), `src/state/menu.ts`, `src/input/InputActions.ts`, `src/entities/PauseMenu.ts`, `src/scenes/AcademyScene.ts` (the clan in the chest context), `tests/chest-layout.test.ts`, `tests/controls.test.ts`.

**Links:** PRD `docs/prds/completed/chest-detail-panel.md`; the chest `2026-11-30-academy-and-trials-05-chest.md`; used next by `docs/prds/bestiary-grid.md` and `docs/prds/completed/inventory-preview.md`.
