# Academy and Trials 02: maps as data — 2026-11-30

**What was built:** `AcademyScene` now runs any `MapDef` (`src/config/maps.ts`) passed in on `init()`, instead of the training ground's size, gate and spawns being module constants. The training ground is the first (and still only) definition, built from its existing obstacle, creature-spawn and spawn-tile constants; it plays exactly as before. A `safe` flag on the definition is wired through (no creatures, no loot, the attack input does nothing) ready for the Academy hub (slice 03) to set it.

**Key decisions:**
- `config/map.ts` keeps only what every map shares and never varies per map: `TILE_SIZE` and `MAP_BORDER_PX`. Everything that used to be a map-specific constant (`MAP_COLS`, `MAP_ROWS`, the derived `MAP_WIDTH_PX`/`MAP_HEIGHT_PX`, the gate tile) moved into `MapDef` fields (`cols`, `rows`, `respawn`) in the new `config/maps.ts`.
- The map's start tile and respawn ("gate") tile are separate fields, since the training ground has always used two different tiles for them (whelp spawn vs. respawn/join point).
- Pure functions that used to read the module constants now take the map's size or a `GridSize` as a parameter instead (`mapBounds(half, cols, rows)`, `stepProjectile(..., mapWidthPx, mapHeightPx)`, `Whelp`'s constructor). This is the same shape slice 01 used for party state: a longer-lived record passed in, not read from a global.
- `validateObstacles` and `validateCreatureSpawn(s)` take a `mapName` and put it at the front of every error, since the same checks now run for more than one map (and will again for the Academy and each Trial).
- `state/maps.ts` adds `validateMap()` (runs both checks plus the safe-map-has-no-creatures rule) and `mapSizePx()`, so the scene and tests have one place to validate or size a definition rather than repeating the three calls.
- The scene (`AcademyScene`) was not renamed, despite the PRD's open question suggesting `WorldScene`: it already runs any map once `create()` reads `this.map` instead of constants, so renaming would only touch call sites for no behavioural gain.

**Patterns introduced:**
- `MapDef` (`src/config/maps.ts`): `name`, `cols`, `rows`, `obstacles`, `start`, `respawn`, `creatureSpawns`, `safe`. `TRAINING_GROUND` is the first instance.
- `validateMap(map)` and `mapSizePx(map)` (`src/state/maps.ts`), covered by `tests/maps.test.ts`, including a second, smaller test-only map to check the validation is size-independent.
- A scene's `init()` now takes an optional map alongside the party, defaulting to `TRAINING_GROUND` when the lobby or a restart doesn't pass one — the same "received from init, defaulted for a bare start" shape the party already used.

**Files changed:**
- `src/config/maps.ts` (new), `src/state/maps.ts` (new), `tests/maps.test.ts` (new), `package.json` (test script)
- `src/config/map.ts` — now only `TILE_SIZE` and `MAP_BORDER_PX`
- `src/config/whelp.ts` — spawn-tile comment updated, no constant changes
- `src/state/movement.ts`, `src/state/projectile.ts` — map size as parameters instead of constants
- `src/state/obstacles.ts`, `src/state/creature.ts` — validation errors take and name the map
- `src/entities/Whelp.ts` — takes a `GridSize` instead of reading `MAP_COLS`/`MAP_ROWS`
- `src/scenes/AcademyScene.ts` — `init()` takes `{ party, map }`; `create()`, `drawMap()`, `followWhelps()`, `joinNewWhelp()`, `respawnWhelp()`, `addWhelp()`, `freshCreatureStates()`, `stepProjectiles()` and `swing()` (the safe-map attack no-op) all read `this.map`
- `tests/obstacles.test.ts`, `tests/creature.test.ts`, `tests/combat.test.ts`, `tests/bestiary.test.ts`, `tests/projectile.test.ts` — updated for the new signatures, reading sizes from `TRAINING_GROUND` instead of the old constants

**Links:** [PRD: Academy and Trials 02](../../docs/prds/completed/academy-and-trials-02-maps-as-data.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
