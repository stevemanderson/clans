# PRD: Academy and Trials 09: Trials from config

Status: completed. 2026-12-01

### Problem
The Trials list holds only a name, a description and a map. The training ground's creatures still respawn forever, and a downed whelp returns to the old gate tile. A run has no shape of its own.

### Goal
Trials are one config table that holds everything a run needs, checked at startup. Each run starts fresh, its monsters stay down once defeated, and whelps respawn at the Trial's start tile.

### Users & Roles
- **Designer (Steve):** authors a Trial as one table entry, and gets a clear startup error when an entry is wrong.
- **Players:** a Trial can now be cleared, since its monsters don't come back.

### Product Fit
Slice 09 of `academy-and-trials.md`. It makes Trials data, which is the overview's goal for the designer. Slices 10 and 13 act on the goal and reward fields this slice adds and checks.

### User Journeys Affected
Changes the Trial run step of **Academy and Trials: the core loop**: monsters don't respawn, and whelps respawn at the start tile.

### Scope
**In scope:**
- The Trial table, replacing slice 07's Trials list. Each entry has a name, a description, a map (size and obstacles), a start tile, monster spawns (an enemy type and a tile each), at most one boss spawn, one or more goals, and reward items.
- The training ground as the first entry, with goal "defeat all monsters" and no reward items yet. Its layout and monsters don't change.
- Startup checks, run on every entry: an unknown enemy type or reward item, a spawn on an obstacle or off the map, an unreachable spawn, no goals, an unknown goal type, or a "defeat the boss" goal without a boss spawn. Each fails with an error that names the Trial and the problem.
- Monsters in a Trial don't respawn.
- A defeated whelp respawns at the Trial's start tile (or the nearest free tile) after the existing respawn delay.
- Every run starts fresh, with all its monsters at full HP.

**Out of scope:**
- Acting on goals and the boss (slice 10). Giving reward items (slice 13).
- The second sample Trial (slice 10).

### Requirements
- **REQ-84** Trials are one config table. Each Trial has a name, a description, a map (size and obstacles), a start tile, monster spawns (an enemy type and a tile each), at most one boss spawn, one or more goals, and its reward items. The table is checked at startup in the same way as the enemy types: an unknown enemy type or item, an unreachable spawn, or a "defeat the boss" goal without a boss fails with a clear error.
- **REQ-86** Monsters in a Trial don't respawn.
- **REQ-88** A defeated whelp respawns at the Trial's start tile after the existing respawn delay.

### Edge Cases & Constraints
- **The map type is slice 02's.** A Trial's map is a map definition, so its obstacle and reachability checks are the same.
- **The training ground's map definition** moves into its Trial entry, so there is one place to edit it.
- **The Academy is not a Trial.** It stays a map definition only.
- **All monsters defeated:** the map is empty until the group leaves by the temporary exit. Slice 10 ends the run instead.
- **Loot drops** from Trial monsters work as they do now.

### Acceptance Criteria Per Requirement
- **REQ-84:** A unit test passes the shipped table and fails each bad case in Scope, checking each message names the Trial. In the game, change a monster's enemy type to "nope": the game fails at startup naming the Trial and "nope".
- **REQ-86:** Defeat every monster in the training ground and wait 20 seconds: none come back. Leave by the exit and start it again: every monster is back at full HP.
- **REQ-88:** Let a whelp be defeated: after the respawn delay it appears at the training ground's start tile.

### Open Questions
- None.

### Where to start
- `src/config/trials.ts` (slice 07): `TrialDef` holds `id`, `name`, `description` and `map`. Grow it into the full table. The map's `creatureSpawns` are the monster spawns, and its `start` is the start tile. `src/config/maps.ts:45` `TRAINING_GROUND` moves into the entry. `src/config/enemy-types.ts` with `src/state/enemy-types.ts:14` `validateEnemyTypes()` is the model for a table and its startup check.
- `src/state/trials.ts` already exists (slice 07) with `validateTrials()` (empty list, duplicate id, no name or description). Extend it rather than starting a new file. Reuse `src/state/maps.ts:94` `validateMap()`, which already runs `validateObstacles()` and `validateCreatureSpawns()` (`src/state/creature.ts:81`) and names the map. Make sure each error also names the Trial.
- `src/state/inventory.ts:171` `validateItems()`: the check for reward items.
- `src/scenes/AcademyScene.ts:488` `startTrial()` restarts the scene with `{ party, map: trial.map }`, so each run already gets fresh creatures from `freshCreatureStates()` (`:789`). Pass the Trial itself so the scene knows it is in one. `:221` calls `validateTrials()` at startup.
- `src/scenes/AcademyScene.ts:729` `respawnCreatures()`: skip it in a Trial. `:752` `respawnWhelp()` uses `this.map.respawn` (the gate). In a Trial, use the start tile.
- Tests: the slice 07 Trials checks live in `tests/phase.test.ts:75`. Move them into a new `tests/trials.test.ts` with this slice's cases.
