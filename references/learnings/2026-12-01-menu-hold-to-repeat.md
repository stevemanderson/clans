# Menu hold to repeat — 2026-12-01
**What was built:** Holding up, down, left or right in a menu steps the cursor once at once, then again after 0.35 s and every 0.09 s until it is let go. It works in the bag, equipment, chest and shop grids, the list pages and the Trial select list, on the keyboard, a pad and the touch move stick, with no change to any page.

**Key decisions:**
- The repeat is added to `DeviceFrame.pressed` in `InputActions`, so every page that reads a direction press gets it. Only the four directions repeat: confirm, cancel, tab, menu and attack stay one step per press.
- The clock is a pure `RepeatClocks` class in `src/state/menu.ts` over a pure `stepRepeat`, keyed by device and direction, so two devices or two directions never share one. `MENU_REPEAT_DELAY_SEC` and `MENU_REPEAT_INTERVAL_SEC` are in `src/config/input.ts`.
- Repeats exist only while a menu is up. The scene tells `InputActions` with `setMenuOpen()` at each branch of its update. It takes effect a frame late, which is harmless: play reads no direction press, and a clock only starts on a real press.
- A clock starts only on a press made while a menu is up. A direction held when a menu opens, or when a scene starts, never repeats until it is let go and pressed again. Walking with the stick held and opening the pause menu does not make the cursor run.
- The lobby's clan choice is left out: it wraps, so a repeat would cycle through every clan about eleven times a second. A future wrapping list should opt out the same way.
- A frame longer than the interval gives one step, and an interval of 0 is clamped, so the clock never divides by zero.

**Not verified here:** how the delay and interval feel by hand; the wiring in `InputActions` (it needs Phaser, so only the pure clocks are tested); a touch stick held diagonally repeats both directions, as a keyboard held in two directions does.

**Files changed:** `src/state/menu.ts`, `src/config/input.ts`, `src/input/InputActions.ts`, `src/scenes/AcademyScene.ts`; `tests/repeat.test.ts` (new), `package.json`.

**Links:** [PRD](../../docs/prds/completed/menu-hold-to-repeat.md), [Standard controls](2026-11-29-controls-standard.md)
