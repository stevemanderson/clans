# PRD: Chest detail panel

Status: draft. 2026-12-05

### Problem
On the chest page the only thing that says what an item is, is one line of text, "Empty cell" or an item name, under the chest grid on the left. It shows no stats, so a player cannot tell a Sword from a Pike before moving it. It also changes only when the cursor moves with keys, so pointing at an item with the mouse tells them nothing.

### Goal
Whatever the cursor or the mouse is on, in the chest or the bag, the page shows the item's name and stats in a block under the bag grid, as the inventory page does.

### Users & Roles
- **Players:** decide what to take from or leave in the chest, on keyboard, pad, touch or mouse.

### Product Fit
Finishes the chest ([Academy and Trials 05](completed/academy-and-trials-05-chest.md)). It reuses the inventory page's stats text ([Weapon stats](completed/academy-poc-17-weapon-stats.md), [Status effects 03](completed/status-effects-03-armour-resistances.md)), so one item reads the same everywhere.

### User Journeys Affected
Opening the chest and moving items between it and the bag. A hover step is added: the cursor follows the mouse, and only a click moves a stack.

```mermaid
flowchart LR
    A[Cursor or mouse is over a cell] --> B{Cell holds a stack?}
    B -- yes --> C[Block under the bag shows name and stats]
    B -- no --> D[Block shows Empty cell]
    C --> E{Confirm or click}
    E -- yes --> F[Stack moves to the other grid]
    F --> G{It all fit?}
    G -- no --> H[Block shows No room]
```

### Scope
In scope: the detail block's place, content and height, and mouse hover on the chest page.
Out of scope: hover on any other page (the inventory, shop and Bestiary pages; the Bestiary grid takes the hover input this PRD adds), a sell price (the chest is not a shop), and any change to how stacks move.

### Requirements
- **REQ-CHEST-1:** The detail block sits directly under the bag grid, at its left edge and no wider than the grid. Nothing is drawn under the chest grid.
- **REQ-CHEST-2:** For a cell that holds a stack, the block shows the item's name (with `x<count>` for a stackable item) and, under it, the item's stats from `itemGearLines`, the same text the inventory page shows, wrapped to the block's width. An item with no stats shows the name only.
- **REQ-CHEST-3:** An empty cell shows "Empty cell". After a move that could not fit anywhere the block shows "No room", as now, until the cursor moves.
- **REQ-CHEST-4:** The block follows the cursor in either grid, the chest or the bag.
- **REQ-CHEST-5:** The pointer moving over a cell of either grid puts the cursor on it, so the block shows that cell. It does not move the stack. A click still moves it. The cursor follows the pointer only on a frame where the pointer has moved, so a mouse left resting does not take the cursor back from the keys.
- **REQ-CHEST-6:** The menu input carries the pointer's hover point (`MenuPresses.hover`) for the keyboard device's mouse, so later pages can use it. It is null for every other device and when the pointer has not moved.
- **REQ-CHEST-7:** The block has a fixed height of four lines, so the layout does not jump as the cursor moves. The panel is as tall as the taller of the chest grid and the bag grid plus the block. The page still fits 1280 by 720 and smaller screens (the existing fit rule, `chestPageFontPx`). The shop page's layout is unchanged.

### Edge Cases & Constraints
- With the default 12 by 12 chest and 6 by 6 bag, the block fits in the empty space under the bag, so the panel does not grow.
- If a chest is configured shorter than the bag, the block adds to the panel's height instead.
- A long stats line, such as a weapon with an effect, wraps to up to three lines. A fourth line is cut with no ellipsis, as other pages do.
- A touch device has no hover. A tap moves the stack, as now, and the block shows the item tapped.
- A remote seat has no hover (network play handles remote menus later).

### Acceptance Criteria Per Requirement
- REQ-CHEST-1: on the default page the block's left edge equals the bag grid's, its width does not exceed it, and the region under the chest grid has no text.
- REQ-CHEST-2: with the cursor on a Sword the block reads the name and `Attack +N, Range N`. A stackable item reads `x<count>`. A shield shows Defence and resistances.
- REQ-CHEST-3: the cursor on an empty cell reads "Empty cell". A confirm on a stack with the other grid full reads "No room".
- REQ-CHEST-4: moving the cursor between the grids updates the block, and it stays under the bag.
- REQ-CHEST-5: a pointer move over a chest cell moves the cursor and no stack moves. A click moves the stack. A resting pointer does not override an arrow key.
- REQ-CHEST-6: a pure test of `menuPresses` shows `hover` set from the frame's point and null without it.
- REQ-CHEST-7: `chest-layout.test.ts` shows the new height rule fits the same screen sizes it checks now, and the shop page's checks pass unchanged.

### Open Questions
- Should the block also show the item's description, if items ever get one? Not now.

### Where to start
- `src/entities/ChestPage.ts`: `describe()` (one line today), `measure()` and `place()` (put the detail under the bag using `bagRects`), and `click()` (the model for a hover handler using `tabAt`).
- `src/entities/InventoryPage.ts:334`: `detailText()` and `statsLine()` are the model; `itemGearLines(item, clan)` is in `src/state/totals.ts:67`. The chest has no clan in its context, so pass none, or add the opener's clan to `ChestContext` if the stats differ by clan.
- `src/state/chestLayout.ts`: add a function for the new height rule. Leave `chestPageHeightEm` and `chestPageFontPx` as the shop uses them.
- `src/state/menu.ts:6`: `MenuPresses` and `menuPresses()`. `src/input/InputActions.ts:197`: the pointer is already read each frame with a `moved` check; add the hover point to the keyboard device's frame (`keyboardSource`, line 257).
- `tests/chest-layout.test.ts`, `tests/menu-panel.test.ts` for the style of the new checks.
