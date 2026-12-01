# Shared one-button combat — 2026-12-01
**What was built:** The keyboard and the pad now aim by the same rule as touch. Each frame the aim is a manual aim if one is in use, else the direction to the nearest living creature in weapon reach, else the way the whelp moves, else it holds. A pad's manual aim is the right stick past the dead zone, the keyboard's is the mouse, and touch's is a drag on ATTACK. Movement keys and the attack key alone are enough to fight.

**Key decisions:**
- One aim step in the scene. `stepAim`, the `aimed` flag and the touch-only `autoAim` frame flag are gone; `stepAutoAim` serves every device and `AimState` is just a direction.
- The mouse is a manual aim for `MOUSE_AIM_HOLD_SEC` (1 s, in `src/config/input.ts`) after it moves over the canvas, or while the left button is down or a click is latched. A pure `stepMouseHold` times it, and it ends at once when the pointer leaves the canvas. The first frame never counts as a move, so a pointer resting at scene start is not manual.
- `DeviceFrame.pointer` is the pointer's current world point while the mouse is manual, and null otherwise. It is read each frame, so the aim stays on the pointer while the camera follows the whelp.
- **Changed feel:** an aim no longer holds forever after the last mouse move or stick push. After a second of no mouse movement it returns to the nearest creature or the movement. A keyboard player aiming at a far creature, then strafing with SPACE held, will see the aim swing to a nearer creature or the strafe direction.
- No turn-in-place control for the keyboard, on purpose. Add a held key if keyboard-only play feels stuck.
- The generated controls note reads the hold time from the config constant, so it cannot go stale.

**Not verified here:** play with a mouse or a pad by hand. The 1 s hold is a first guess and may want 0.5 to 2 s. The pointer reading in `InputActions` has no automated test (no Phaser in the test setup), only the pure timer and the aim rules.

**Files changed:** `src/state/aim.ts`, `src/config/input.ts`, `src/config/controls-doc.ts`, `src/input/InputActions.ts`, `src/scenes/AcademyScene.ts`; `tests/aim.test.ts`, `tests/controls.test.ts`; `references/documents/controls.md`, `references/documents/stack.md`.

**Links:** [PRD](../../docs/prds/completed/shared-one-button-combat.md), [Touch one-button combat](2026-12-01-touch-one-button-combat.md)
