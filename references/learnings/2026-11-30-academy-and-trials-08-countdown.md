# Academy and Trials 08: Countdown — 2026-11-30

**What was built:** A Countdown phase between Trial select and the Trial itself. A pick starts a 3-2-1 timer shown over the Trial select list, with the picked Trial's name; any joined device's cancel during it returns to Trial select (cursor still on the picked row, nothing picked, no ready flag changed), and when it runs out the picked Trial starts, same as a direct pick did before.

**Key decisions:**
- The timer is a pure step function, `stepCountdown()` (`src/state/phase.ts`), built on the same shape as `tickRespawn()` (`src/state/respawn.ts`): clamp at zero, report `due` once on the frame it runs out. It also folds in every joined device's cancel for that frame (`findIndex`, first in device order wins, same tie rule as `stepTrialSelect()`), reported before the clamp so a cancel always beats the countdown ending in the same frame.
- Cancelling out of the countdown is a smaller rollback than cancelling out of Trial select: it only resets the scene's `phase` and clears the picked Trial, with no `markMustReenter()` call, since the PRD says nobody's ready flag changes. A second cancel, now back in Trial select, re-triggers the existing slice 07 path (readyState reset, phase back to "academy").
- `TrialSelect` (`src/entities/TrialSelect.ts`) keeps the list open and merely draws a new overlay (`showCountdown()`/`hideCountdown()`) on top of it, at a higher depth, rather than closing and reopening the menu — the list stays visible underneath so the cursor's position on the picked row is still there if the countdown is cancelled.

**Patterns introduced:**
- `src/state/phase.ts`: `CountdownPresses`, `CountdownStep`, `stepCountdown()` — a frame-stepped countdown timer with a multi-device cancel, for any future phase that needs "a few seconds, cancellable by any device" (the pattern `tickRespawn()` set for a single-device timer).
- `src/config/countdown.ts`: `COUNTDOWN_SEC`, the lone config value for the countdown's length.

**Files changed:**
- `src/state/phase.ts` (`GroupPhase` gains `"countdown"`; `CountdownPresses`, `CountdownStep`, `stepCountdown()`)
- `src/config/countdown.ts` (new)
- `src/entities/TrialSelect.ts` (`showCountdown()`, `hideCountdown()`, the overlay's graphics and text objects)
- `src/scenes/AcademyScene.ts` (`openCountdown()`, `updateCountdown()`; `updateTrialSelect()`'s pick now opens the countdown instead of starting the Trial directly)
- `tests/phase.test.ts` (`stepCountdown()` ticked through its three steps, the end, and cancel)

**Links:** [PRD: Academy and Trials 08](../../docs/prds/completed/academy-and-trials-08-countdown.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
