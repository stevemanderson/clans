# Control remapping — 2026-12-02
**What was built:** a Controls tab in the pause menu. The opener remaps their own device (keyboard keys, or a pad's buttons by model), the layout saves in the browser at once, and Reset brings the defaults back. Game logic is unchanged: it still reads named actions.

**Key decisions:**
- **An override layer, not a second table.** `src/config/input.ts` keeps the table as the defaults and holds a `LayoutSource` that `KEYBOARD_BINDINGS` (a getter per action) and `gamepadButtonIndex` read first. `src/input/layouts.ts` is the one browser-aware module: it installs itself as the source, caches layouts, and owns `localStorage` and Phaser's key names. `DEFAULT_KEYBOARD_BINDINGS` and `defaultGamepadButtonIndex` stay for the doc and for steal logic.
- **The rules are pure** in `src/state/layout.ts` over an injected store: `assignKey` and `assignPad` (steal, refuse the last menu, confirm or cancel binding, refuse reserved F5, F11, F12, the D-pad and Home), `sanitize*`, `load*`, `save*`, `clear*`. A bad store is the default and never throws. A pad layout is under `clans.controls.pad.<browser id>`.
- **A remap applies at once.** `InputActions` rebinds its keys when `layouts.keyboardVersion` changes, so the new keys work as soon as the menu closes, not at the next scene.
- **Raw presses come from the input layer.** `DeviceFrame.raw` is the first presses of keys (from `ANY_KEY_DOWN`, never key repeat) or pad buttons (not held last frame). A button held when the page opens is never a press. The page assigns on the press after the one that selected the row, because the page reads raw input before it handles confirm.
- **A bad layout cannot trap the player.** `DeviceFrame.fixedPressed` is the presses of the default direction, confirm, cancel and tab bindings. The Controls page sets `fixedNavigation` and the menu merges them in; other pages do not get them.
- **While the page waits for a key** `PauseMenu.capturing()` is true: the menu drops every other press that frame, and the scene does not let the menu key close the menu.
- **Prompts name the layout.** The lobby's Join and Start lines and the character hint use `layouts.keyboardPrompt` and `padPrompt` (the connected pads' own buttons, the standard pad's when none is connected). The Start line now reads "Esc or I" (the key label) not "ESC or I".
- **Skill is remappable too.** The PRD's action list predates the skill action, so skill is on both the keyboard and pad lists.

**Not done / to check by hand:** the in-game acceptance steps (a real pad, F5 while waiting, a key held at page open) were not run in a browser. The generated doc says it shows defaults only.

**Files changed:** `src/state/layout.ts`, `src/input/layouts.ts`, `src/entities/ControlsPage.ts` (new); `src/config/input.ts`, `menu-tabs.ts`, `controls-doc.ts`, `src/input/InputActions.ts`, `src/entities/MenuPage.ts`, `PauseMenu.ts`, `src/scenes/AcademyScene.ts`, `LobbyScene.ts`, `src/state/characters.ts`, `references/documents/controls.md` (regenerated), `tests/layout.test.ts`.

**Links:** [PRD](../../docs/prds/completed/controls-remap.md), [Standard controls](2026-11-29-controls-standard.md), [Touch rename and delete](2026-12-02-touch-rename-delete.md).
