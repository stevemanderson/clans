# Touch one-button combat — 2026-12-01
**What was built:** The touch layout lost its right aim stick. ATTACK is one large button where the stick was, and holding it and dragging aims by hand. With no drag the aim follows the way the whelp moves and turns to the nearest living creature within weapon reach. A thumb on the move stick and a thumb on ATTACK now work at once.

**Key decisions:**
- The rules are two pure functions in `src/state/aim.ts` (`nearestCreatureDir`, `stepAutoAim`) with no device named. `DeviceFrame.autoAim` says which devices use them (touch now), so keyboard and pad can adopt them later with no new aim logic. The existing `stepAim` for mouse and right stick is untouched.
- A drag is the touch-down point to the current point, clamped by `clampStick`, then the shared dead zone. The pointer stays captured, so a drag that leaves the button keeps aiming.
- Priority is drag, then a creature in reach, then movement, then hold. Auto-turn uses weapon reach with no cone, so the bow turns from further away than the claw.
- A creature on the whelp's own centre has no direction and is skipped, so the aim falls back to movement.
- `StickRole` is now `"move"` only. The layout check needs the move stick and allows at most one button with `aims`.
- The first code-review run used the wrong repo (the agent's cwd was the kit, not the worktree). Pass the worktree path as the review target.

**Patterns introduced:** `aims` on a layout button; `autoAim` on a device frame.

**Not verified here:** play on a real phone (thumb reach, button size, drag distance) and a headless screenshot. There is no DOM test harness, so the drag handling in `TouchControls.ts` (REQ-4 vector, REQ-5 captured drag, cancel and blur clearing it) has no automated test beyond the pure rules.

**Files changed:** `src/state/aim.ts`, `src/config/touch.ts`, `src/config/input.ts`, `src/config/controls-doc.ts`, `src/input/TouchControls.ts`, `src/input/InputActions.ts`, `src/scenes/AcademyScene.ts`; `tests/aim.test.ts`, `tests/stick.test.ts`; `references/documents/controls.md`, `references/documents/stack.md`.

**Links:** [PRD](../../docs/prds/completed/touch-one-button-combat.md), [Mobile touch controls](2026-12-01-mobile-touch-controls.md), [Academy POC 13](2026-11-29-academy-poc-13-aim-mouse-and-stick.md)
