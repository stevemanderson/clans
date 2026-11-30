# PRD: Standard controls

Status: completed. 2026-11-29

### Problem
Controls are spread across three places. Bindings are in `src/config/input.ts`, the gamepad's per-model differences are in a substring-matched override list in the same file, and the pause menu reads mouse clicks with its own listener (`src/entities/PauseMenu.ts`) outside the input layer. Adding a controller model or a new action means touching several places, and players cannot find out what each control does without reading code.

### Goal
Every device (keyboard with mouse, a standard gamepad, a gamepad with a model override) gets the same action set, with the same names and the same layout. One table in code defines every binding, and a generated reference doc shows it to players and to the team. Adding a controller model is a data row, not a logic change. No player on the keyboard or the standard pad sees a change in how controls feel.

### Users & Roles
- **Player:** one person per device, on keyboard, a standard gamepad or the SN30 Pro. Learns the controls from the reference doc.
- **Designer (Steve):** changes a binding or adds a controller model in one place.
- **Developer:** reads game and menu logic against action names only, never key names or button indices.

### Product Fit
The Academy POC requires that every action is reachable from the keyboard alone, and the gamepad is an addition (`completed/academy-poc.md`). The stack reference describes the game as a top-down RPG with same-screen multiplayer, where each device drives its own whelp (`completed/same-screen-multiplayer.md`). A single control set per action fits both. It also keeps the Academy's controls honest for the next territories, which the same layer must serve.

### User Journeys Affected
This changes no player-facing step. It changes how the pause menu takes a mouse click (the tab row) and which table defines the controls. The flowchart shows the menu's input path after the change.

```mermaid
flowchart LR
    device[Device press or click] --> layer[InputActions reads it]
    layer --> frame[DeviceFrame: pressed, down, pointer, pointerPressed]
    frame --> menu[PauseMenu: tabs, up, down, confirm, cancel]
    frame --> play[AcademyScene: move, aim, attack]
```

### Scope
**In scope:**
- One control table in `src/config/input.ts`: every action, with its binding for the keyboard, the mouse, the standard gamepad and each gamepad model profile.
- Controller model profiles as data rows, replacing the current override list.
- The pause menu's mouse tab clicks read through `InputActions`, not a listener of its own.
- A generated control reference doc, `references/documents/controls.md`, written from the table by a script, with its line in `references/documents/INDEX.md`.
- Tests that pin the table: every action has a binding on the keyboard and on the standard pad.

**Out of scope (later work):**
- In-game remapping (a settings screen that rebinds keys and buttons).
- New actions or new bindings. Bindings keep their current values, except where a requirement says otherwise.
- Touch controls.
- Two players on one keyboard (same-screen-multiplayer out of scope).
- Changing tab keys. Q/R and LB/RB stay (decided by Steve).

### Requirements
- **REQ-1:** `src/config/input.ts` holds one table that lists every action (move, aim, attack, menu, confirm, cancel, tabPrev, tabNext) with its binding for the keyboard, the mouse, the standard gamepad and each gamepad profile. No other file names a key or a button index.
- **REQ-2:** Every action has a binding on the keyboard and on the standard gamepad. An action may have no mouse binding (only attack, aim and tab clicks have one).
- **REQ-3:** Each gamepad model is a profile row (matched by a substring of the pad id) that lists only the buttons it differs on. An unknown pad uses the standard profile. Adding a model needs a row in the table and no logic change.
- **REQ-4:** The SN30 Pro profile keeps its current effective bindings: attack on index 9, menu on 11, tabPrev on 6, tabNext on 7, and confirm and cancel on the standard indices (0 and 1).
- **REQ-5:** Keyboard bindings keep their current values: Arrows and WASD move, Space and J attack, Esc and I menu, Enter and E confirm, X and Backspace cancel, Q and R switch tabs.
- **REQ-6:** The mouse belongs to the keyboard device only. Its aim (world point), its left click as attack, and its tab clicks in the pause menu all come through `InputActions` in the keyboard device's `DeviceFrame`. `PauseMenu` no longer adds its own pointer listener.
- **REQ-7:** A tab click counts only when the device that opened the menu is the keyboard device (same-screen-multiplayer REQ-36). This gate moves to `InputActions`' frame, so the scene no longer toggles the menu's pointer flag.
- **REQ-8:** `npm run controls:doc` writes `references/documents/controls.md` from the table: one row per action, one column per controller, with the values a player sees (key names, button names such as A, B, RT, LB). Running it twice gives the same file.
- **REQ-9:** A test fails if `references/documents/controls.md` is out of date with the table.
- **REQ-10:** Players on the keyboard or the standard pad see no change in play: the same keys and buttons do the same things, and the same frame reaches each menu and each whelp as before.

### Edge Cases & Constraints
- A pad whose id matches no profile uses the standard profile. It drives every action it has buttons for.
- Two profiles could match one pad id. The first match in the table wins, and the doc generator fails if a profile can never match (a dead row).
- Unplugging a pad still drops its frame (same-screen-multiplayer REQ-37). Nothing here changes that.
- The generated doc must be readable without a build step, so it is plain Markdown with a table.
- Performance: the table is read once per frame, as now. No per-frame allocation is added.
- Testability: the table and the profile lookup stay free of Phaser imports, so they run under the existing `esbuild` test setup.

### Acceptance Criteria Per Requirement
- **REQ-1:** a grep for key names (`"SPACE"`, `"ENTER"`) and for button indices outside `src/config/input.ts` finds none.
- **REQ-2:** the test in REQ-9's file walks every action and asserts a keyboard binding and a standard pad binding.
- **REQ-3:** a unit test adds a fake profile row for a new pad id and checks its buttons resolve with no change to `InputActions`.
- **REQ-4:** a unit test checks the SN30 profile's resolved index for each action against the values listed.
- **REQ-5:** a unit test checks the keyboard table against the list above.
- **REQ-6:** with the pause menu open, a mouse click on a tab switches it. `PauseMenu.ts` contains no `scene.input.on` call. A grep confirms this.
- **REQ-7:** a click on a tab with a gamepad as the menu's owner does nothing. Tested with a fake frame.
- **REQ-8:** running the script twice leaves `git diff` empty the second time.
- **REQ-9:** change one binding in the table without rerunning the script, and the test fails.
- **REQ-10:** the existing test suite passes unchanged, and a manual check on keyboard and the SN30 Pro shows the same behaviour as before (attack, menu, tabs, confirm, cancel).

### Open Questions
- **Profile precedence.** Two profiles matching one pad id is not expected. Proposed: fail the generator rather than pick silently.
