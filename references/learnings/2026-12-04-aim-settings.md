# Aim settings — 2026-12-04
**What was built:** a pause-menu Aim tab where each device sets how its own whelp aims: Manual aim (`while used` or `stay`), Auto-turn (on or off) and, on the keyboard only, Mouse hold (0.5, 1, 1.5, 2 or 3 s). Settings apply on the next frame, are saved in the browser and reset to the defaults. A D-pad that a pad reports as axes now works too.

**Key decisions:**
- **The rule is an argument, the defaults are the old rule.** `stepAutoAim(a, manual, target, move, rule = DEFAULT_AIM_RULE)` takes an `AimRule` (`mode`, `autoTurn`) and names no device, so every existing aim test passes unchanged. Under `stay`, `AimState` carries `held: true` after a manual aim, and only the next manual aim replaces it. Before any manual aim, `stay` follows auto-turn and the movement. `while used` never sets `held`, so its states are the same objects as before.
- **A skill charge keeps its steering.** `steerAim` still turns by the move input while charging (Clan skills 01, REQ-139), and keeps `held` so the aim holds again afterward.
- **Settings are pure, saved per device kind.** `state/aimSettings.ts` has the defaults, the choices, `sanitizeAimSettings` (each bad field falls back alone), `stepAimSetting` (wraps) and load, save and clear over an injected store. The kind is `keyboard`, `touch` or `pad.<model id>`, so a pad keeps its values in any slot, as remapping does. The storage helpers of Control remapping (`storeRead`, `storeWrite`, `storeRemove` in `state/layout.ts`) are exported and shared, under their own `clans.aim.` keys.
- **One in-memory store.** `input/aimSettings.ts` (`aimSettings`) reads a kind from the browser once, then holds it, so no frame reads the store. The scene asks it for the whelp's own device each frame, and `InputActions` asks it for the keyboard's mouse hold.
- **Its own tab.** Aim is a tab after Controls, not one Settings tab. Left and right, or confirm, change the picked setting. A one-line note shows when `stay` and auto-turn are both on.
- **The D-pad can be axes.** An 8BitDo in D-input mode has no D-pad buttons 12 to 15 and reports a hat axis (9) or axes 6 and 7. `dpadFromAxes` (`state/stick.ts`) reads those when no D-pad button is pressed, and the result goes the same way as the stick, for movement and for menu presses.

**Patterns introduced:** `AimRule` and `DEFAULT_AIM_RULE`; `AimSettingsStore`; `AimPage` (a RowList page with left and right); the exported `store*` helpers.

**Not done / watch:** the Aim page itself is not covered by a test, since pages load Phaser and the suites do not. The REQ-1 menu test and the check that a second device's presses change nothing rest on the pure tests and on the menu giving a page only the opener's presses. The D-pad fallback is not tried on real hardware; the axis layouts are the usual ones. `stay` is the open question from the PRD: drop it if nobody asks for it after a play test.

**Links:** [PRD](../../docs/prds/completed/aim-settings.md), [Control remapping](2026-12-02-controls-remap.md), [Controls](../documents/controls.md).
