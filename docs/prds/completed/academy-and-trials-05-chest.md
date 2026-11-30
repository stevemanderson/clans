# PRD: Academy and Trials 05: Chest

Status: completed. 2026-11-30

### Problem
The bag is 6 by 6 cells and fills with loot. A player has nowhere to keep items they aren't carrying, and no reason to come home between runs except to heal.

### Goal
Each dorm room has a chest owned by that room's player. Using it opens a chest page where items move between the chest and the whelp's bag.

### Users & Roles
- **Players:** store loot and spare weapons in their own chest, and take them out again.
- **Designer (Steve):** sets the chest size with one config value.

### Product Fit
Slice 05 of `academy-and-trials.md`. Slice 13 sends reward items that don't fit the bag to the chest.

### User Journeys Affected
Adds the chest step to **Academy and Trials: the core loop**.

```mermaid
flowchart LR
    hub[Academy] -- confirm next to own chest --> page[Chest page: chest grid and bag]
    page -- confirm on a stack --> moved[Stack moves to the other grid]
    moved --> page
    page -- cancel --> hub
    hub -- confirm next to another player's chest --> hub
```

### Scope
**In scope:**
- A chest in each dorm room, placed in the Academy config, blocking movement like the bed.
- A chest per party member (slice 01), 12 by 12 cells by default, set by one config value. It starts empty and lives in memory.
- The use action (slice 04) on your own chest opens the chest page. Another player's chest, or an unowned room's chest, does nothing.
- The chest page shows the chest grid and the whelp's bag side by side, with one cursor that moves across both, as the inventory page does between the bag and the equipment slots.
- Confirm on a filled cell moves the whole stack to the other grid. It first tops up matching stacks there, then fills the first empty cell. Whatever doesn't fit stays where it was.
- The keyboard device can click a cell to move it, as on the inventory page.
- Cancel closes the page.

**Out of scope:**
- Moving part of a stack, sorting, or equipping from the chest. Equipment stays on the inventory page.
- Saving the chest between page loads (overview: no save and load).

### Requirements
- **REQ-79** Each dorm room has a chest, owned by that room's player. Using it opens a chest page showing the chest grid and the whelp's bag, and items move between them. Only the owner can open it. The chest is 12 by 12 cells, set by one config value.

### Edge Cases & Constraints
- **One page at a time on the shared screen:** the chest page behaves like the pause menu. It freezes play, only the device that opened it drives it, and no other device can open the pause menu or another chest until it closes.
- **The other grid is full:** nothing moves, and the page shows "No room".
- **A stack that partly fits:** the part that fits moves, and the rest stays.
- **Screen size:** the page fits a 12 by 12 grid and the 6 by 6 bag on a 1280 by 720 window. Cells shrink with the font size, as the inventory page's do.
- **State:** the move rule is a plain function over two cell grids, testable without Phaser. It reuses the bag's stacking rules.

### Acceptance Criteria Per Requirement
- **REQ-79:** Collect whelp scales in the training ground, open your chest in the Academy, and move the scales into it: the bag cell empties and a chest cell fills. Move them back. Fill the bag, then move a stack from the chest: "No room" shows. Player 2 presses confirm next to player 1's chest: nothing opens. Change the config value to 4 by 4: the chest grid shows 16 cells. A unit test covers the move rule: topping up matching stacks, the first empty cell, a partial fit and a full target.

### Open Questions
- None. Freezing play while the chest is open was agreed with Steve on 2026-11-30, to match the pause menu for now. Letting the others keep walking in the safe Academy can come later.

### Where to start
- `src/entities/InventoryPage.ts:37` `CURSOR_POINTS`: one cursor across the bag and the slots. The chest page puts the chest grid where the slots are. Copy the page's cell sizing (`:106`) and `click()` (`:195`), or factor out a shared cell-grid drawer.
- `src/state/inventory.ts:45` `addItem()`: the stacking rule the move reuses. A new `moveStack()` sits beside it, with tests in `tests/inventory.test.ts`.
- `src/config/items.ts:6-8` `BAG_COLS`/`BAG_ROWS`: put `CHEST_COLS`/`CHEST_ROWS` beside them.
- `src/config/academy.ts:10` `interface DormRoom` and `:77` `ACADEMY_DORMS` (slice 03, bed from slice 04): add a chest tile to each dorm room, and add it to the obstacle list at `:93` as the bed is.
- `src/state/maps.ts:43`: the bed checks (inside its own room, an open tile next to it). Run the same checks for the chest.
- `src/config/training-ground.ts:4` `ObstacleKind` and `src/entities/Obstacles.ts:59` (the `bed` case): add `chest`, a blocking tile drawn by kind.
- `src/state/fixtures.ts:8` `interface Fixture` (slice 04): add the `chest` kind. `src/scenes/AcademyScene.ts:191` builds the fixture list from the dorms, and `:343` `useFixture()` handles each kind: the chest opens the chest page.
- `src/scenes/AcademyScene.ts:271` `updateMenu()`, `:294` `openMenu()` and `:302` `closeMenu()`: the model for a page one device owns. `update()` at `:247` freezes play while the menu is open; the chest page needs the same gate, and the menu press must not open while it is up.
- `src/state/party.ts:10` `interface PartyMember` and `:22` `createPartyMember()` (slice 01): add the chest to each member.
- `tests/fixtures.test.ts` and `tests/maps.test.ts`: the bed's tests, the model for the chest's. A new test file must also be added to the `test` script in `package.json`.
