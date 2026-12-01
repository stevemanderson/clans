# Academy and Trials 11: Timer and wipe — 2026-12-01

**What was built:** A Trial now has a clock and a losing end. A timer starts at 0:00 when the countdown ends and counts up as the first line of the goal panel ("Time 1:05"). The pause menu freezes it. When every joined whelp is down at the same moment, the Trial fails: the group returns at once to its dorm rooms, every whelp at full HP, keeping the XP and items it earned. The Trial is not marked completed.

**Key decisions:**
- The rules are pure functions in `src/state/trialRun.ts`: `tickTrialTimer()`, `formatTrialTime()` (whole minutes and seconds, rounded down), `groupWiped(down flags)` and `trialOutcome(goalsMet, wiped)`. Completion wins a tie with a wipe in the same frame.
- The timer is `AcademyScene.trialSeconds`, reset in `create()`. The countdown ends by restarting the scene on the Trial, so zero there is the end of the countdown. It ticks just past the menu and chest gates in `update()`, so it freezes with play and only counts frames that play. Phaser stops the loop in a hidden tab, so a hidden tab adds nothing.
- A whelp counts as down while its respawn timer runs (`respawn !== null`), whatever its device. An unplugged joystick's whelp can still be hit, so it counts like any other. The wipe is read after `settleDefeats()`, which marks new downs and then ticks the respawn timers. So a whelp whose timer runs out in the same frame another falls is back up, and the run goes on.
- `checkGoals()` became `checkTrialEnd()`: it updates the panel, then completes or fails the run. Both ends share `returnToAcademy(completed)`, which restores full HP to every downed whelp and restarts the scene on the Academy. In a wipe that is every whelp.
- The timer's final value is the run's time, since either end restarts the scene that frame. Slice 12 reads it for the results and failure screens.

**Patterns introduced:**
- A run clock ticked by frame time only on frames that play, placed after the pause gate rather than paused by a flag. A new frozen state (a results screen, say) freezes it by returning early before that point.

**Files changed:**
- `src/state/trialRun.ts` (new)
- `src/entities/GoalPanel.ts` (a time line above the goal lines; `update(time, goals)`)
- `src/scenes/AcademyScene.ts` (`trialSeconds`; `checkTrialEnd()`, `failTrial()`, `returnToAcademy()`)
- `tests/trial-run.test.ts` (new; timer tick, pause hold, format, wipe rule, same-frame tie), `package.json` (test script)

**Links:** [PRD: Academy and Trials 11](../../docs/prds/completed/academy-and-trials-11-timer-and-wipe.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
