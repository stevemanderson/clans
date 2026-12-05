# Bestiary grid — 2026-12-05
**What was built:** The Bestiary tab is a grid of monster portraits, one cell per enemy type in table order, with the selected type's stats beside the grid (or below it on a narrow screen) and a "Seen 3 of 11" line above. A seen type's portrait is the placeholder creature sprite enlarged by a whole number to fill its cell. An unseen type is a dark silhouette of the same shape with a "?", and its stats read "???".

**Key decisions:**
- One function, `portraitFor(type, seen, cell)` in `src/state/portrait.ts`, decides what a cell shows, as plain rectangles with no Phaser import. Real monster art replaces it there and nowhere else. The sprite's three colours moved to `config/creature.ts` so the portrait and the creature texture cannot drift.
- The page keeps its text size and scrolls when it is taller than the panel, rather than being shrunk to fit as a page with no scroller is. A first version had no scroller and a code review caught it: on a phone the stats would have been cut off at the minimum font. The page provides `scroller` and `cursorBand()`, so the arrow keys move the cursor and the scroll follows it. Rectangles, the cursor and the "?" marks are cut to the view by `clipRectY`.
- The page's height is that of the tallest entry across all types (measured, not assumed), so it does not resize as the cursor moves between types with more or fewer abilities. The old claim that an unseen type has the same row count as a seen one is only true while no type has several abilities.
- Hover reuses the menu input from the chest slice. `PauseMenu` passes `MenuPresses.hover` to a page that has the new optional `hover(x, y)`, and the page acts only when the pointer enters a different cell, so a resting mouse never overrides the keys.
- `bestiaryRows` (the whole list) is kept though the page no longer uses it, because `tests/bestiary-rows.test.ts` compares it with `bestiaryLines`, which keeps the two renderings of the table from drifting.

**Patterns introduced:**
- `MenuPage.hover?(x, y): boolean`, the pointer's counterpart to `click?`, returns true when the page changed.
- A grid page that scrolls: its own `scroller` and `cursorBand()`, with graphics cut to the view by the page itself (the menu clips only text).
- `state/bestiaryLayout.ts`: `bestiaryLayout` (wide or stacked arrangement, columns, cell size), `bestiaryGridPoints`, `seenText`, `clipRectY` and `gridRowTop`, all pure.
- `bestiaryEntryRows(type, seen)` and `seenCount` in `state/enemy-types.ts`.

**Files changed:** `src/entities/BestiaryPage.ts` (rewritten), `src/state/portrait.ts` and `src/state/bestiaryLayout.ts` (new), `src/state/enemy-types.ts`, `src/entities/MenuPage.ts` and `src/entities/PauseMenu.ts` (the hover hook), `src/config/creature.ts` and `src/entities/Creature.ts` (shared colours), `tests/bestiary-grid.test.ts`.

**Links:** PRD `docs/prds/completed/bestiary-grid.md`; the Bestiary `2026-11-29-academy-poc-12-bestiary-menu.md` and its unseen rule `2026-12-01-academy-poc-12b-bestiary-unseen.md`; the hover input in `2026-12-05-chest-detail-panel.md`.
