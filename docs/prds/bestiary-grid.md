# PRD: Bestiary grid

Status: draft. 2026-12-05

### Problem
The Bestiary is one long scrolling list of text. Nothing shows what a monster looks like, and finding one means scrolling past every other monster's stats.

### Goal
The Bestiary is a grid of monster portraits. The player picks one and its stats show beside it. A monster the group has not defeated is a silhouette with a "?".

### Users & Roles
- **Players:** look up a monster they met, or see how many are left to find.
- **Designer (Steve):** replaces a portrait when real monster art exists, in one place.

### Product Fit
Builds on the Bestiary ([PRD 12](completed/academy-poc-12-bestiary-menu.md)) and its unseen rule ([PRD 12b](completed/academy-poc-12b-bestiary-unseen.md)). It uses the cell grid the inventory and chest pages share and the hover input added by [Chest detail panel](completed/chest-detail-panel.md), which must be merged first.

### User Journeys Affected
Opening the pause menu's Bestiary tab.

```mermaid
flowchart LR
    A[Open Bestiary tab] --> B[Grid of portraits, first selected]
    B --> C[Move cursor, hover or click a portrait]
    C --> D{Type seen?}
    D -- yes --> E[Stats panel shows the type]
    D -- no --> F[Stats panel shows ???]
```

### Scope
In scope: the grid, the portraits (placeholder art), the selection, the stats panel and the layout for wide and narrow screens.
Out of scope: real monster art, animation, a "how to find it" hint, and any change to the stats or to when a type counts as seen.

### Requirements
- **REQ-BEST-1:** The tab shows one cell per entry in `ENEMY_TYPES`, in table order, in a grid drawn like the chest and inventory grids. Each cell holds the type's portrait.
- **REQ-BEST-2:** A seen type's portrait is its placeholder drawing (the creature sprite in the type's colour) enlarged by a whole number to fill the cell, so the pixels stay crisp. An unseen type shows the same shape as a dark silhouette with "?" on it. One function, `portraitFor(type, seen)`, decides this, so real art replaces it in one place.
- **REQ-BEST-3:** One cell is selected, marked with the same cursor as the other grids. Up, down, left and right move it, as in the chest. A pointer moving over a cell selects it, and a click selects it. Confirm does nothing. Cancel closes the menu, as now. Tab left and right still change tabs.
- **REQ-BEST-4:** A stats panel shows the selected type: its name, then Max HP, Contact damage, Speed, Weapon, Armour and Abilities, with the same text as today (`bestiaryRows`). An unseen type shows "???" for its name and every stat, in the same rows, so selecting it does not change the panel's height.
- **REQ-BEST-5:** On a wide screen the grid is on the left and the panel on the right. On a narrow or portrait screen (a phone) the panel is under the grid. The grid has as many columns as fit, and the page scrolls only when it must, as the menu's other pages do.
- **REQ-BEST-6:** The first type is selected when the tab opens. The selection stays while the menu is open. A type seen since the menu last opened shows as seen on the next open, as now.
- **REQ-BEST-7:** The tab says how many types are seen, as "Seen 3 of 11", above the grid.

### Edge Cases & Constraints
- A table of one type, or of dozens, still lays out: the grid wraps, and past what fits it scrolls.
- The cursor never leaves the grid, and it stays on a cell when the screen is resized.
- Touch has no hover. A tap selects.
- Two players can have the menu open (same-screen play). Each has its own selection, but the seen set is shared.
- Portraits must stay legible at the smallest cell size the layout uses (16 px minimum, as the chest's).

### Acceptance Criteria Per Requirement
- REQ-BEST-1: the grid's cell count equals `ENEMY_TYPES.length`, in order.
- REQ-BEST-2: a pure test shows `portraitFor` gives a seen drawing and an unseen silhouette. The enlarge factor is a whole number for every cell size.
- REQ-BEST-3: a pure test of the selection move matches `nearestInDirection` over the grid's points, and a hover or click point maps to the right cell.
- REQ-BEST-4: the existing `bestiary-rows` checks pass, and a new check shows one type's rows equal its slice of the full list. An unseen type has the same row count as a seen one.
- REQ-BEST-5: a layout test shows the wide and narrow arrangements for 1280 by 720 and 390 by 844.
- REQ-BEST-6 and REQ-BEST-7: a test shows the opening selection and the count text for a seen set of none, some and all.

### Open Questions
- Portraits at placeholder quality are coloured squares. Should the grid wait for real art? It does not need to: the swap is one function.
- Should an unseen monster's silhouette hint at its size? Not until real art exists.

### Where to start
- `src/entities/BestiaryPage.ts` (the page, a `MenuPage` over a `RowList` today) and `src/entities/MenuPage.ts` (the `MenuPage` interface and `PageScroller`). `src/entities/InventoryPage.ts` is the model for a page with a cursor over a grid, and `src/entities/ChestPage.ts` for the grid, `nearestInDirection` and `tabAt` use.
- `src/entities/CellGrid.ts`: `cellGridRects` and the cursor look. `src/state/menu.ts`: `nearestInDirection`, `tabAt` and the `hover` field added by the Chest detail panel.
- `src/state/enemy-types.ts:bestiaryRows`: split out `bestiaryEntryRows(type, seen)` for one type and build `bestiaryRows` from it, so `tests/bestiary-rows.test.ts` still holds.
- `src/entities/Creature.ts:123`: `creatureTextureKey(scene, color)` is the portrait's source for now.
- `src/config/menu-tabs.ts:22`: where the page is created. `tests/bestiary.test.ts` and `tests/bestiary-rows.test.ts` for the style of checks.
