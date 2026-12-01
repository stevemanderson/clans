# Academy and Trials 10: Goals and the boss — 2026-12-01

**What was built:** A Trial now ends. Each Trial's goals ("defeat all monsters", "defeat the boss") are checked once a frame. When every goal is met, the group returns at once to its dorm rooms with its progress, and the Trial joins the group's completed set. The select menu marks completed Trials with `[completed]`. A goal panel, fixed to the top-left of the screen, shows one line per goal ("Monsters 3 / 4", "Boss: not defeated"), turning green once met. A second sample Trial, the Brute's den, ships with its own map, three blobs and a boss: the Brute, drawn in purple. The training ground's temporary exit is gone.

**Key decisions:**
- Goal progress and completion are pure functions in `src/state/trials.ts`: `goalProgress(goals, { monsters, boss })` and `trialComplete(progress)`. They take defeat flags, not creature states, so tests need no scene. `trialDefeats(trial, flags)` splits the scene's per-creature flags into monsters and boss. The boss is the last creature, because `freshCreatureStates()` appends it.
- "defeat-all-monsters" counts the boss too, so the Brute's den would read "Monsters n / 4" if it had that goal.
- The check runs in `checkGoals()` after `settleDefeats()`, and a met Trial restarts the scene straight away. So the last monster and the boss falling in the same frame complete the Trial once, that frame.
- The completed set is a `ReadonlySet<string>` of Trial ids passed through scene `init` data, alongside the party, rather than kept in a module global or the party array. `markCompleted()` returns a new set. The Trial select menu reads it once, at construction, since it only changes between scene runs.
- A whelp that is down when the Trial completes gets `restoreFullHp()` before the return, as a respawn would give it. Loot on the map is lost with the scene.
- An enemy type may set `color`. `Creature` makes one texture per body colour (`creature-placeholder-<hex>`). A type with no colour keeps the teal blob.
- The startup check now rejects "defeat-all-monsters" on a Trial with no monsters and no boss, which would otherwise complete on its first frame.
- `MapDef.doorTiles`, `checkDoor()` and `allInZone()` are removed with the temporary exit (slice 03, REQ-96). Nothing else used them.
- **Merges only with slice 11.** Without the timer and wipe, a group that can't beat a Trial can only reload the page.

**Patterns introduced:**
- Screen-fixed text over the map (`src/entities/GoalPanel.ts`): drawn by the HUD camera at zoom 1 and added to the main camera's ignore list, like the HUD strips and menus. It redraws only when a line or its met flag changes.

**Files changed:**
- `src/config/enemy-types.ts` (optional `color`; the `brute` boss)
- `src/config/trials.ts` (`BRUTE_DEN` map and its Trial; training ground loses `doorTiles`)
- `src/config/maps.ts`, `src/state/maps.ts` (`doorTiles` and `allInZone()` removed)
- `src/state/trials.ts` (`trialDefeats()`, `goalProgress()`, `trialComplete()`, `markCompleted()`, `trialRowName()`; the empty "defeat-all-monsters" check)
- `src/entities/GoalPanel.ts` (new), `src/entities/Creature.ts` (colour per type), `src/entities/TrialSelect.ts` (completed mark)
- `src/scenes/AcademyScene.ts` (`completed` field and init data; `goals()`, `checkGoals()`, `completeTrial()`; `checkDoor()` removed)
- `tests/trials.test.ts` (both Trials, each goal type, both goals, same-frame finish, the completed set and mark), `tests/bestiary.test.ts` (the boss), `tests/maps.test.ts` (door checks removed)

**Links:** [PRD: Academy and Trials 10](../../docs/prds/completed/academy-and-trials-10-goals-and-boss.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
