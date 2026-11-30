# PRD: Academy and Trials 07: Trial select menu

Status: completed. 2026-11-30

### Problem
When the whole group is in the ready area, nothing happens. The group still reaches the training ground through the temporary door, and there's no place to choose what to play.

### Goal
When every whelp is ready, a Trial select menu opens that every device drives together. Picking a Trial starts it at once. The front door replaces the temporary Academy door.

### Users & Roles
- **Players:** agree on a Trial in one shared menu, from any device, or back out.

### Product Fit
Slice 07 of `academy-and-trials.md`. It adds the group phase, which slices 08 to 12 extend.

### User Journeys Affected
Adds the Trial select step to **Academy and Trials: the core loop**. The phases this slice adds:

```mermaid
stateDiagram-v2
    [*] --> Academy: game starts
    Academy --> TrialSelect: every whelp ready
    TrialSelect --> Academy: a player cancels
    TrialSelect --> Trial: a player picks a Trial
    Trial --> Academy: every whelp on the temporary exit
```

### Scope
**In scope:**
- A group phase in plain state: Academy, Trial select, Trial. Every joined whelp is always in the same phase.
- A Trials list in config. For now each entry has a name, a description and the map it runs. Its one entry is the training ground. Slice 09 makes this the full Trial table.
- The menu opens when every joined whelp is ready. The whelps stop moving while it is open.
- The menu lists each Trial's name and description, with one cursor that every joined device moves (up and down).
- The first device to press confirm picks the Trial under the cursor. The keyboard device can click a row to pick it.
- A device's cancel closes the menu and returns to the Academy. That device's whelp is no longer ready until it leaves the ready area and enters it again.
- A pick starts the Trial at once: the group moves to its map, and each whelp is placed on a free tile near its start tile.
- The temporary Academy door from slice 03 is removed. The temporary exit in the training ground stays until slice 10.

**Out of scope:**
- The countdown (slice 08). The completed mark (slice 10).

### Requirements
- **REQ-81** When every joined whelp is ready, the Trial select menu opens and the whelps stop moving. The menu lists every Trial's name and description.
- **REQ-82** Every joined device drives the menu. All devices move one shared cursor, and the first device to confirm picks that Trial. A device's cancel input closes the menu, and that player's whelp is no longer ready.

### Edge Cases & Constraints
- **Two devices confirm in the same frame:** the first in device order picks. Both would pick the same row, since the cursor is shared.
- **Two devices move the cursor in the same frame:** each move applies in device order.
- **A joystick unplugged while the menu is open:** the menu stays open and the other devices drive it.
- **A single player:** the menu opens as soon as that whelp is in the ready area.
- **The pause menu** can't open while the Trial select menu is open.
- **One Trial in the list:** the cursor stays on it.
- **State:** the phase, the cursor and the "must re-enter" flag are plain state, testable without Phaser (overview).

### Acceptance Criteria Per Requirement
- **REQ-81:** Two players: whelp 1 enters the ready area and nothing opens. Whelp 2 enters and the menu opens, listing the training ground with its description. Neither whelp moves while it is open.
- **REQ-82:** With the menu open, player 2 moves the cursor and player 1 sees it move. Player 1 confirms: the training ground starts with both whelps near its start tile. Back in the Academy (through the temporary exit), open the menu again and player 2 presses cancel: the menu closes, whelp 2 is not ready, and the menu doesn't reopen until whelp 2 steps out and back in. Unit tests cover the phase changes, the shared cursor and the re-enter rule.

### Open Questions
- **Where the menu sits on screen** is a placeholder: centred, like the pause menu panel.

### Where to start
- `src/entities/PauseMenu.ts:33`: the model for a screen-space panel drawn by the HUD camera. A new `src/entities/TrialSelect.ts` follows it.
- `src/state/menu.ts:19` `menuPresses()` and `:50` `stepRow()`: the presses and cursor rules to reuse, read for every joined device rather than one owner.
- `src/scenes/AcademyScene.ts:255` `update()`: the pause menu gate at `:290` (`menuOwner`) is where the phase check goes. The ready check for the HUD strips is at `:671`.
- `src/state/ready.ts:7` `isReady()` (slice 06): add the re-enter rule beside it.
- The temporary door to remove: `src/config/academy.ts:106`, and its handling described at `src/scenes/AcademyScene.ts:96`.
- New `src/state/phase.ts` and `src/config/trials.ts`, with `tests/phase.test.ts`.
