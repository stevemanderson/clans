# Mobile touch controls — 2026-12-01
**What was built:** Touch is a third input device (`touch`) beside the keyboard and pads. A DOM overlay draws two sticks and ATTACK, USE, BACK and MENU buttons; `InputActions` reads it each frame as a source and builds a `DeviceFrame` like any other. A tap on the canvas is the touch device's `pointerPressed`, so every page that takes a click takes a tap with no page-specific code. The page blocks stray gestures, respects safe areas, requests fullscreen and landscape, and shows a rotate hint in portrait.

**Key decisions:**
- The layout is data (`TOUCH_LAYOUT` in `src/config/touch.ts`, sizes in vh, positioned above the HUD strip), checked at startup by `validateTouchLayout` against the control table: unknown or duplicate actions, missing sticks and overlaps on one side all throw. The overlay is built from it, so no scene names a control.
- Each `CONTROLS` row has a `touch` label; the generated doc gets a Touch column and the same stale-doc test covers it.
- The dead zone and rescale moved to pure `src/state/stick.ts`, shared by the pad and touch sources, so a drag and a pad stick feel the same.
- A tap goes to the touch frame only when the overlay exists. With no touch device a touch still fills the keyboard click as before, so desktops and existing behaviour are unchanged.
- Buttons latch: a touch shorter than a frame is still seen once. Held controls clear on `pointercancel`, window blur, hiding and rotation, so nothing sticks.
- Fullscreen is requested only on a real `pointerup`, since a touch counts as a user gesture on release and a cancel does not.
- `#game` is inset by the safe areas, and the controls' strip height is read from it, so the controls line up with the HUD under a notch.

**Patterns introduced:**
- A device source in `InputActions` (`keyboardSource`, `padSource`, `touchSource`) all returning the same frame shape; a new device kind is a source and a table column.
- `startTouchControls()` at startup and `touchControls()` as the singleton the sources and the lobby read; the touch device exists exactly when it is not null.
- Pure stick maths: `clampStick`, `rescaleDeadZone`, `stickFromDrag`, `stickAimDirection`, `pushedDirections`.

**Not verified here:** two-thumb play, frame rate and thumb sizing on a real phone, and the fullscreen request on a device. Only a headless 640 by 360 screenshot was checked (centre and strip clear). The lobby reads `touchControls()` only to word its join hint.

**Files changed:** `src/config/touch.ts`, `src/input/TouchControls.ts`, `src/state/stick.ts` (new); `src/input/InputActions.ts`, `src/config/input.ts`, `src/config/players.ts`, `src/state/players.ts`, `src/config/controls-doc.ts`, `src/scenes/LobbyScene.ts`, `src/main.ts`, `index.html`; `tests/stick.test.ts`.

**Links:** [PRD](../../docs/prds/completed/mobile-touch-controls.md), [Standard controls](2026-11-29-controls-standard.md)
