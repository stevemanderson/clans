# PRD: Academy and Trials 02: Maps as data

Status: completed. 2026-11-30

### Problem
The game's one map is built from module constants: `MAP_COLS` and `MAP_ROWS`, the gate tile, `TRAINING_GROUND_OBSTACLES` and `CREATURE_SPAWNS`. The movement bounds, the whelp's spawn check and the camera read them directly. A second map would mean a second copy of the scene.

### Goal
One scene runs any map from a map definition passed in when it starts. The training ground is the first definition and plays exactly as it does now. Later slices add the Academy and the Trials as more definitions, without another scene.

### Users & Roles
- **Players:** see no change.
- **Designer (Steve):** describes a map as one config entry.

### Product Fit
Groundwork for the Academy hub (slice 03) and for Trials as data (slice 09), which the overview says Steve authors without code changes.

### User Journeys Affected
None. The training ground behaves as it does now.

### Scope
**In scope:**
- A map definition type: size in tiles, obstacles, start tile, respawn tile (today's gate), creature spawns, and a `safe` flag.
- The training ground as one definition, built from today's constants. Its values don't change.
- The scene takes the map definition when it starts, along with the party (slice 01). Everything that reads the map size reads it from the definition: the drawn ground and border, movement bounds for whelps and creatures, roam targets, the spawn check in `Whelp`, and the camera clamp.
- The startup checks run per definition: obstacles, reachability from the start tile, creature spawns.
- A safe map has no creatures and no loot, and the attack input does nothing on it. The training ground is not safe. The flag exists now so slice 03 only sets it.

**Out of scope:**
- The Academy map (slice 03). The Trial table (slice 09), which will reuse this map type.
- Any change to the training ground layout.

### Requirements
- **REQ-95** The scene that runs the world loads a map definition when it starts: size, obstacles, start tile, creature spawns, and whether it is safe. The map size, bounds, camera and checks all come from that definition. The training ground is one such definition and plays as it does now.

### Edge Cases & Constraints
- **Error messages** name the map that failed (for example "training ground: obstacle at (16, 10) listed twice") rather than `config/training-ground.ts`, since several maps will share the checks.
- **A safe map with creature spawns** fails the startup check.
- **Maps of different sizes:** the camera and HUD layout work for a map smaller than the screen, since the Academy will be smaller than the training ground.
- **Performance:** no change. 60 fps with four whelps and the training ground's creatures.

### Acceptance Criteria Per Requirement
- **REQ-95:** A unit test checks a valid definition passes and that each bad case (obstacle off the map, an unreachable tile, a creature on an obstacle, a safe map with creatures) throws with the map's name in the message. A second, small test map (used only by the test) passes with a different size. In the game, the training ground looks and plays as before: the same obstacles, creatures, bounds, respawn at the gate and camera. Starting the scene with a temporary safe test map shows no creatures, and the attack input does nothing.

### Open Questions
- **Scene name.** The scene is still `AcademyScene` but runs any map. Renaming it (for example `WorldScene`) is up to the build.

### Where to start
- `src/config/map.ts`: `MAP_COLS`, `MAP_ROWS`, `ACADEMY_GATE_*`. The tile size stays a constant, and the rest moves into the definition.
- `src/config/training-ground.ts` and `src/config/creature.ts:7` `CREATURE_SPAWNS`: the training ground's definition is built from these. A new `src/config/maps.ts` holds the type and the training ground entry.
- `src/state/movement.ts:52` `mapBounds()` reads the constants. Give it the map size.
- `src/entities/Whelp.ts:31` checks the spawn against `MAP_COLS`/`MAP_ROWS`, and `:62` calls `mapBounds`.
- `src/scenes/AcademyScene.ts:172-192` (the checks and setup in `create()`), `:589` (camera clamp: `sharedCentre` with `MAP_WIDTH_PX`/`MAP_HEIGHT_PX`), `:623` `drawMap()`.
- `src/scenes/AcademyScene.ts:318` (mid-game join) and `:539` (respawn) place whelps near `ACADEMY_GATE_*`. Both read the respawn tile from the definition.
- `src/state/obstacles.ts:26` `validateObstacles()` and `src/state/creature.ts:79` `validateCreatureSpawns()`: their messages name the config file. Pass the map's name instead.
