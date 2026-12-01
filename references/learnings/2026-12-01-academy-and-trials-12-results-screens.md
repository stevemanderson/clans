# Academy and Trials 12: Results and failure screens — 2026-12-01

**What was built:** A Trial no longer drops the group straight back in the Academy. Completing it opens a results screen and failing it a failure screen. Each shows the Trial's name, "Trial complete" or "Trial failed", the run's time and each player's XP gained in the run, in their whelp's colour. Play holds still under the screen. Any joined device's confirm press sends every whelp back to its own dorm room, at full HP if it was down.

**Key decisions:**
- The screens are two new group phases, `"results"` and `"failed"`, in `src/state/phase.ts`. The scene doesn't restart when the Trial ends. It changes phase, and `update()` returns early for those phases before the pause-menu gate. So the screens freeze the monsters, the whelps and the Trial timer, and the pause menu can't open over them.
- The completed set the group takes home is worked out when the Trial ends (`completedOnReturn`) and used on dismiss. A completion adds the Trial and a failure leaves the set unchanged. `returnToAcademy()` is unchanged and now runs on dismiss.
- XP per player is a plain `number[]` parallel to the players, reset in `create()` (the end of the countdown). `grantRunXp()` in `src/state/trialRun.ts` wraps `grantXp()` and counts the rise in the whelp's XP. XP is a running total that a level-up doesn't spend, so a reward that crosses a threshold counts in full. XP thrown away at the level cap isn't gained, so it counts as 0.
- Dismiss reads each device's confirm *press* (`menuPresses`), not whether it is held. A confirm held down from the fight therefore doesn't dismiss the screen. `resultsDismissedBy()` returns the first device in order. An unplugged joystick reads as no press, so the other devices can still dismiss the screen.
- The screen's text comes from the pure `runSummary()`. `src/entities/ResultsScreen.ts` is a plain view in the pause menu's placeholder style. Slice 13 adds the reward items line.

**Patterns introduced:**
- A frozen end-of-run phase: change phase instead of restarting the scene, return early in `update()` before the menu gate, and do the deferred scene change on a confirm.
- A counter that wraps a state mutation (`grantRunXp` around `grantXp`) and measures the before/after change, so the base rule stays untouched.

**Files changed:**
- `src/state/phase.ts` (`"results"`, `"failed"`, `resultsDismissedBy()`)
- `src/state/trialRun.ts` (`createRunXp()`, `grantRunXp()`, `runSummary()`)
- `src/entities/ResultsScreen.ts` (new)
- `src/scenes/AcademyScene.ts` (`runXp`, `completedOnReturn`, `showResults()`, `updateResults()`; `completeTrial()`/`failTrial()` open the screen)
- `tests/trial-run.test.ts`, `tests/phase.test.ts` (XP counts, across a level-up and at the cap, screen text, dismiss rule)

**Links:** [PRD: Academy and Trials 12](../../docs/prds/completed/academy-and-trials-12-results-screens.md), [series overview](../../docs/prds/completed/academy-and-trials.md), [slice 11](2026-12-01-academy-and-trials-11-timer-and-wipe.md)
