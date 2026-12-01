# Academy and Trials 09: Trials from config — 2026-12-01

**What was built:** The Trials list became the full Trial table (`src/config/trials.ts`): each entry has a name, a description, a map definition (size, obstacles, start tile, monster spawns), an optional boss spawn, one or more goals and reward items. `validateTrials()` checks every entry at startup and prefixes each error with `Trial "<id>":`. In a Trial, defeated monsters stay down and a downed whelp respawns at the start tile. Each run restarts the scene, so the monsters start fresh at full HP.

**Key decisions:**
- The Trial's start tile and monster spawns are its map's `start` and `creatureSpawns`, not separate fields, so `validateMap()` covers off-map spawns, spawns on obstacles, duplicates, unknown enemy types and reachability (`validateObstacles()` proves every open tile can be reached from the start tile, so a spawn on an open tile is reachable).
- The boss is checked by running `validateCreatureSpawns()` over the monsters plus the boss, which also catches a boss on a monster's tile. The boss spawns with the monsters in `freshCreatureStates()`. Slice 10 acts on it.
- `MapDef.respawn` (the gate) is now optional, and a Trial map that sets one fails at startup, since the scene would ignore it. The training ground lost its gate in the move. The scene respawns a whelp at `map.start` in a Trial, and at `respawn ?? start` elsewhere.
- The scene takes `{ party, trial }` for a Trial run and `{ party, map }` for the Academy. Started with neither, it plays `TRIALS[0]`. `this.trial` being non-null is what "in a Trial" means: `respawnCreatures()` is skipped there.
- Goal types are a const tuple (`TRIAL_GOAL_TYPES`) with a derived union type. The startup check still tests membership at runtime, so a cast or hand-edited value fails with a clear error. A goal listed twice also fails.
- Rewards are `{ item, count }`, so slice 13 can handle a stack that only partly fits.

**Patterns introduced:**
- Wrapping a sub-validator's error to add context (`try { validateTrial(...) } catch (e) { throw new Error(\`Trial "${id}": ${msg}\`) }`), so the shared map and spawn checks stay unchanged and every message still names the Trial.

**Files changed:**
- `src/config/trials.ts` (`TrialDef` grows `boss`, `goals`, `rewardItems`; `TRIAL_GOAL_TYPES`, `TrialReward`; the training ground's map definition moves in as the named `TRAINING_GROUND`, which its entry uses, so reordering the table never changes it)
- `src/config/maps.ts` (`TRAINING_GROUND` removed; `respawn` optional)
- `src/state/trials.ts` (`validateTrial()`, wrapped errors)
- `src/state/enemy-types.ts` (the unknown-type message points at both spawn files)
- `src/scenes/AcademyScene.ts` (`trial` field; `init()` takes a Trial; `startTrial()` passes it; `respawnCreatures()` skipped in a Trial; `respawnWhelp()` uses the start tile; the boss spawns)
- `tests/trials.test.ts` (new: the shipped table, every bad case naming the Trial; slice 07's Trials checks moved here from `tests/phase.test.ts`), other tests import `TRAINING_GROUND` from `config/trials`

**Links:** [PRD: Academy and Trials 09](../../docs/prds/completed/academy-and-trials-09-trials-config.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
