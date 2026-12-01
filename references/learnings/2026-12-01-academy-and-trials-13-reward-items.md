# Academy and Trials 13: Reward items — 2026-12-01

**What was built:** The first time the group completes a Trial, each player gets every reward item in the Trial table. Each item goes into the bag. What doesn't fit goes into that player's chest, and what doesn't fit there is dropped. Under each player's XP line, the results screen lists their items and where each part went: bag, chest or dropped. A repeat run or a failure gives no items and shows no items line. This is the last slice, so the Academy and Trials series is done.

**Key decisions:**
- Rewards are given when the Trial completes, before the results screen opens, not when the screen is dismissed. They go straight into the party's bags and chests, which the whelps share by reference, so nothing is waiting to be given if the scene ends.
- "First time" belongs to the group. The scene passes `!this.completed.has(trial.id)` from slice 10's completed set. It is read before `markCompleted`, whose result only applies on the way home.
- A stack that partly fits is split into up to three grants (bag, chest, dropped), in that order. Each grant is one part of the screen line, so the player sees exactly where every item went.
- The chest uses the bag's stacking rule. `addToCells()` in `src/state/inventory.ts` makes the private `addToGrid()` available for any grid, so stacking stays in one place.
- The sample rewards are placeholders: the training ground gives 5 whelp scales, and the Brute's den gives a pike and 10 whelp scales.

**Patterns introduced:**
- `giveTrialRewards(party, rewards, firstCompletion)` in `src/state/rewards.ts`: a plain function over the party that changes bags and chests and returns one `RewardGrant[]` per member (item, count, place).
- `rewardLine()` turns the grants into one screen line, or `""` for none. `runSummary()` gained `items: string[]` (always empty for a failure), and `ResultsScreen` hides an empty line and leaves no gap for it.

**Files changed:**
- `src/state/rewards.ts` (new), `src/state/inventory.ts` (`addToCells()`), `src/state/trialRun.ts` (`RunSummary.items`)
- `src/config/trials.ts` (placeholder rewards)
- `src/entities/ResultsScreen.ts` (an items line under each player's XP line)
- `src/scenes/AcademyScene.ts` (`completeTrial()` gives rewards and passes them to the screen)
- `tests/rewards.test.ts` (new: bag, chest, dropped, a partial fit, a repeat run, screen lines), `tests/trials.test.ts`

**Links:** [PRD: Academy and Trials 13](../../docs/prds/completed/academy-and-trials-13-reward-items.md), [series overview](../../docs/prds/completed/academy-and-trials.md), [slice 12](2026-12-01-academy-and-trials-12-results-screens.md), [slice 05](2026-11-30-academy-and-trials-05-chest.md)
