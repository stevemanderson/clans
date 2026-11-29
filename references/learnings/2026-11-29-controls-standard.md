# Standard controls — 2026-11-29
**What was built:** Every binding now lives in one table in `src/config/input.ts`: a row per action with its keyboard keys, mouse, and standard-gamepad button. Each gamepad model is a profile row that lists only the buttons it differs on. The pause menu's tab clicks come through `InputActions` in the keyboard device's frame, and `PauseMenu` no longer adds its own pointer listener. `npm run controls:doc` writes `references/documents/controls.md` from the table, and a test fails when that file is stale.

**Key decisions:**
- One table, with the old exports kept as views of it. `KEYBOARD_BINDINGS`, `GAMEPAD_BUTTONS` and `gamepadButtonIndex` are derived from the table, so the existing tests and callers did not change.
- Aim has no keyboard key. On the keyboard device, the mouse pointer is the aim. The PRD asked for a keyboard binding on every action, so the test counts the mouse as aim's binding and exempts aim from the keyboard check. A new key would have been a new binding, which the PRD ruled out.
- Profiles are a separate table, not extra columns on the action table. A profile lists only what it differs on, and an unknown pad uses the standard column.
- Button names travel with indices. The SN30 Pro's index 9 is named "RT" in its profile, not "Start", so the reference doc shows what a player reads on the pad.
- A profile is dead if its id is empty or contains an earlier profile's id. Both the generator and the test reject it. Two profiles that overlap but are both reachable are allowed, under first-match.
- The click's screen point is captured on `POINTER_DOWN` and taken once per frame, so a click between frames is still seen once. Pads never carry a click, so a gamepad owner's menu cannot click a tab. The gate is the frame's contents, not a flag the scene toggles.

**Patterns introduced:**
- `CONTROLS` and `PAD_PROFILES` in `src/config/input.ts`: the only file that names a key or a button index. A grep of `src` outside it finds none.
- `resolvePad(profiles, padId, id)`: the profile's binding for a control, else the standard one. It is pure, so a test can pass a fake profile.
- `validateProfiles(profiles)`: throws on a dead profile row.
- `menuPresses(frame)` in `src/state/menu.ts`: a device's frame becomes the menu's presses, and a null frame presses nothing.
- `renderControlsDoc()` in `src/config/controls-doc.ts`: the reference doc's text, with no file access, so the test can compare it with the file on disk.

**Files changed:**
- `src/config/input.ts`: the table, the profile table, `resolvePad`, `validateProfiles`, and the derived views.
- `src/input/InputActions.ts`: `pointerPressed` on `DeviceFrame`; the click listener, removed on destroy; the D-pad goes through the profile lookup.
- `src/entities/PauseMenu.ts`: the pointer listener, the `pointerEnabled` flag and `setPointerEnabled` are gone; `frame()` handles the click.
- `src/scenes/AcademyScene.ts`: `updateMenu` passes `menuPresses` of the owner's frame; no pointer flag is set.
- `src/state/menu.ts`: `MenuPresses` and `menuPresses`.
- `src/config/controls-doc.ts`, `scripts/controls-doc.ts`, `references/documents/controls.md`: the generated reference.
- `tests/controls.test.ts`: pins the table, the SN30 indices, profile matching, the dead-row check, the menu's presses, and the doc.
- `package.json`: `controls:doc` script; the test is added to `npm test`. `.gitignore`: `scripts/.build/`.

**Verified:**
- `npm test` passes, including the new controls suite. The existing `menu-tabs` test passes unchanged.
- `npm run typecheck` is clean. Running `controls:doc` twice gives the same file.
- Grep: `PauseMenu.ts` has no `scene.input.on`; no key names or button indices appear outside `src/config/input.ts`.

**Open and not verified:**
- REQ-10's manual check on keyboard and the SN30 Pro (attack, menu, tabs, confirm, cancel) was not run. It needs a browser and the pad.
- The doc-drift test was not run as a negative test (changing a binding and seeing it fail). It is a plain string comparison.

**Links:** PRD `docs/prds/completed/controls-standard.md`; the reference `references/documents/controls.md`; the table `src/config/input.ts`; the related pause-menu tab entry in `docs/prds/completed/academy-poc-10-menu-tabs.md`.
