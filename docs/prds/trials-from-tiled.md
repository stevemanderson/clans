# PRD: Trials from Tiled

Status: draft. 2026-12-05

### Problem
A Trial is written as code in `config/trials.ts`: a list of wall tiles by column and row, a list of monster spawns, a goal and rewards. Laying out a map that way means counting tiles, and the designer cannot see it until the game runs.

### Goal
The designer lays out a Trial's map in Tiled, the standard map editor, and `npm run trials:import` turns it into a Trial in the game, checked by the same rules a hand-written Trial passes. A bad map fails with a message that names the file, the layer and the tile.

### Users & Roles
- **Designer (Steve):** paints walls, trees and rocks, places the start, monsters and the boss, sets the goals and rewards, and sees the map as he builds it.
- **Developer:** keeps one data format, `TrialDef`, as the contract.

### Product Fit
Serves the Academy and Trials design: Trials as data ([Academy and Trials 09](completed/academy-and-trials-09-trials-config.md)). It uses the existing map and Trial checks (`validateMap`, `validateTrials`) so an imported Trial cannot do anything a written one cannot. It starts the art pipeline with the [Art previewer](completed/art-previewer.md): the tileset made in an art editor is the one Tiled uses.

### User Journeys Affected
A developer journey for making a Trial. Players see a Trial in the select list as now.

```mermaid
flowchart LR
    A[Edit maps/name.tmj in Tiled] --> B[npm run trials:import]
    B --> C{Every check passes?}
    C -- no --> D[Message names file, layer and tile]
    D --> A
    C -- yes --> E[src/config/trials-imported.ts written]
    E --> F[Trial appears in the Trial select]
```

### Scope
In scope: the Tiled project and placeholder tileset, the conventions for layers and properties, the import script, the generated file, joining the imported Trials to `TRIALS`, the checks, the tests, and a reference doc.
Out of scope: traps and new goal types (they need game mechanics of their own, so each is its own PRD; the importer rejects an unknown object type, so one cannot slip in unnoticed), turning the existing seven Trials into `.tmj` files (see the open questions), an in-game editor, the Academy's map, animated tiles, and real tile art.

### Requirements
- **REQ-TILED-1:** `maps/` holds one Tiled map (`.tmj`, JSON) per imported Trial, a tileset, and a Tiled project file. The tile size is 16 px. A map must be finite, with uncompressed data (CSV or an array); anything else is an error that says how to change the setting in Tiled.
- **REQ-TILED-2:** A tile layer named `obstacles` holds the terrain. Each tile in the tileset has a custom property `kind` set to an obstacle kind a Trial may use: `wall`, `tree` or `rock`. Each painted tile becomes one obstacle at its column and row. A tile with no `kind`, or a kind the Trial may not use (`bed`, `chest`, `shopkeeper`), is an error.
- **REQ-TILED-3:** An object layer named `markers` holds point objects. One of type `start` is the whelp's start tile. Points of type `monster`, with a property `enemy` naming an enemy type id, are creature spawns. At most one point of type `boss`, with the same `enemy` property, is the boss. An object of any other type is an error naming it.
- **REQ-TILED-4:** Map properties carry the rest of the `TrialDef`: `id` (defaults to the file name), `name`, `description`, `goals` (a comma list of `defeat-all-monsters` and `defeat-the-boss`), `rewards` (a comma list of `item:count`), `order` (a number) and, optionally, `restockGold` and `restockItems` (a comma list of `item:count`).
- **REQ-TILED-5:** `npm run trials:import` reads every `maps/*.tmj`, checks it, and writes one generated file, `src/config/trials-imported.ts`, exporting the imported Trials as typed `TrialDef` data with a header saying it is generated. It writes nothing when any map fails, and it reports every error it finds, not only the first.
- **REQ-TILED-6:** The checks are the game's own. An imported Trial passes `validateMap` (no tile twice, none on the start, every open tile reachable) and `validateTrials` (known item ids, a boss for `defeat-the-boss`, and the rest), and every `enemy` is a known type (`findEnemyType`). The importer adds only what Tiled needs: the layers exist, the sizes match, and objects sit inside the map. Every error names the file, and the layer and tile (`col,row`) where there is one.
- **REQ-TILED-7:** `TRIALS` is the hand-written Trials followed by the imported ones, sorted by `order` then `id`, so the Trial select lists them with no other change. A duplicate `id` between the two sets is an error at startup.
- **REQ-TILED-8:** A placeholder tileset, `maps/clans.tsx` with its image, has one tile each for wall, tree and rock, in the same colours the game draws them. `npm run trials:tileset` regenerates the image, so no binary art is hand-made.
- **REQ-TILED-9:** One example map, `maps/example.tmj`, ships and imports to a playable Trial with a start, a few monsters, a boss and a goal. It is listed after the others.
- **REQ-TILED-10:** `references/documents/trials-in-tiled.md` explains how to install Tiled, open the project, paint, place markers, set the map properties, import, and read an error. It has an `INDEX.md` line.
- **REQ-TILED-11:** A test fails when the committed `trials-imported.ts` differs from what the importer makes from `maps/`, so a map edited and not imported is caught. This follows `tests/controls.test.ts`, which does the same for `controls.md`.

### Edge Cases & Constraints
- An empty `obstacles` layer is allowed, as an open field.
- A map with no `start`, two `start`s or two `boss`es is an error.
- `defeat-the-boss` with no `boss` is an error (the existing rule).
- Objects are placed by their point in pixels. The importer takes the tile it falls in, so a point drawn on a tile's edge goes to the tile to its right and below.
- A Trial's map size is the Tiled map's width and height. The game camera handles any size, but the checks run on it.
- Rewards or restock naming an unknown item id are errors naming the id.
- The importer uses no new packages. A `.tmj` is JSON, and the script follows the `controls:doc` pattern (esbuild, then node).
- Tiled is installed on the designer's machine (`pacman -S tiled`). The importer does not need it, so tests and the container build run without it.
- Imported Trials still pass `npm test` in the container build, as `Dockerfile.web` runs it.

### Acceptance Criteria Per Requirement
- REQ-TILED-1: a fixture with an infinite map, or with compressed data, fails with a message naming the Tiled setting.
- REQ-TILED-2: a fixture with a `wall` tile at (3,4) gives an obstacle `{kind: "wall", col: 3, row: 4}`. A tile with no `kind`, and one of kind `bed`, each fail.
- REQ-TILED-3: a fixture gives the right start, monsters and boss. An unknown object type and a second boss each fail.
- REQ-TILED-4: map properties become the `TrialDef` fields, and the defaults apply. A goal name the game does not know fails.
- REQ-TILED-5: a bad map leaves the generated file unchanged, and two bad maps give both errors.
- REQ-TILED-6: a spawn on a wall, an unreachable pocket, an unknown `enemy` and an unknown reward item each fail with a message that names the file and the tile.
- REQ-TILED-7: the example is last in the Trial select list, and a duplicate id throws.
- REQ-TILED-8: the tileset image is reproduced byte for byte by the script.
- REQ-TILED-9: the example imports and `validateTrials` passes.
- REQ-TILED-10: the doc exists, is indexed, and `kb-index check` passes.
- REQ-TILED-11: the staleness test passes now and fails after a map is edited without an import.

### Open Questions
- Should the existing seven Trials become `.tmj` files? That needs an exporter, the reverse of this one (`TrialDef` to `.tmj`), so they can be opened in Tiled. It is worth doing, but it is a second slice. Until then, the seven stay in code, and only new Trials use Tiled.
- Should the generated file be committed or made at build time? It is committed, like `controls.md`, so a build needs no extra step and a diff shows the change. Say if you would rather generate it.
- The tile art is placeholder. The real tileset comes from the art editor later, and the `kind` property is set on those tiles in Tiled.

### Where to start
- `src/config/trials.ts`: `TrialDef` (line 32), `TRIALS` (line 195) and the existing maps (`TRAINING_GROUND`, `BRUTE_DEN`) show the shape to produce. `TRIALS` becomes the hand-written list plus the imported one.
- `src/config/maps.ts` (`MapDef`, `MapCreatureSpawn`) and `src/config/training-ground.ts:4` (`ObstacleKind`, `ObstaclePlacement`).
- `src/state/maps.ts:119` (`validateMap`) and `src/state/trials.ts:81` (`validateTrials`). `src/state/enemy-types.ts:findEnemyType` for the enemy ids.
- `scripts/controls-doc.ts` and `package.json`'s `controls:doc` for the esbuild-then-node pattern, and `tests/controls.test.ts` for the staleness check against a committed file.
- Put the pure conversion (Tiled JSON in, `TrialDef` or errors out) in `src/state/tiled-import.ts`, with no Phaser import, so `tests/trials-import.test.ts` can run it on fixtures under `tests/fixtures/`. The script only reads files, calls it and writes the output.
- The tileset PNG can be written by a small script with Node's `zlib`, with no packages.
- Tiled's JSON format: layers have `type` (`tilelayer`, `objectgroup`), a `data` array of tile ids (0 is empty, ids are 1-based per tileset `firstgid`), `properties` as a list of `{name, type, value}`, and objects have `x`, `y` and `type` (or `class`, in newer versions; accept both).
