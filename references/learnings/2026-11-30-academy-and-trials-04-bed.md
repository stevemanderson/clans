# Academy and Trials 04: Bed — 2026-11-30

**What was built:** Each dorm room has a bed (`src/config/academy.ts`, `DormRoom.bed`), a new obstacle kind that blocks movement and is drawn as a placeholder sprite (`Obstacles.ts`). A whelp's confirm press, while it stands on any of the eight tiles around a fixture, uses the nearest one if it owns it: its own bed restores full HP and shows a brief "Rested" text (`RestedText.ts`); another player's bed, or an unowned room's bed, does nothing. The adjacency, nearest-with-a-tie and ownership rules are pure functions in a new `src/state/fixtures.ts`, built for reuse by the chest (slice 05).

**Key decisions:**
- `Fixture` (`{ kind, owner, tile }`) is a standalone state shape, not folded into `DormRoom`. `AcademyScene.create()` derives the one fixture list from `map.dorms` once, at scene start; the scene itself never touches dorm config shapes directly when deciding what confirm does. The chest will extend `Fixture.kind` and append to this same list, not add a second use pathway.
- The use action is read in `movePlayers()`, right after `swing()`, following the same per-device, per-frame pattern (a `useFixture(p, frame)` call per player) rather than a second pass over `this.players`. It only runs while the menu is closed, since `movePlayers()` itself is skipped whenever `updateMenu()` returns true — no extra guard was needed for the "confirm goes to the menu, not the bed" edge case.
- The tie rule (two fixtures equally near) is "first in config order," so `nearestFixture()` keeps the first strictly-nearest match and never overwrites it on an equal distance, rather than comparing with `<=`.
- The startup bed check (`validateMapBeds()` in `state/maps.ts`) is two independent checks, not one: the bed tile must be one of the dorm's own listed floor tiles ("inside its own room"), and at least one of its eight neighbours must be in bounds and open ("reachable" — the existing flood-fill in `validateObstacles` already guarantees every *open* tile is reachable from the start tile, so checking "at least one neighbour is open" is sufficient without re-deriving reachability).
- "Rested" is a self-removing `scene.add.text()` + tween, following the `playSwingArc()` pattern in `SwingArc.ts` (a function, not an entity class, for a one-shot effect with no update loop).

**Patterns introduced:**
- `src/state/fixtures.ts`: `Fixture`, `eightNeighbors()`, `isAdjacentTile()`, `nearestFixture()` (nearest-with-first-tie), `ownsFixture()`. No Phaser import; `tests/fixtures.test.ts` covers it directly.
- `ObstacleKind` gained `"bed"`, alongside `"wall" | "tree" | "rock"`; a fixture that blocks movement is just another obstacle placement, drawn by kind in `Obstacles.ts`.
- `Player.owner` (`AcademyScene.ts`): the join index, set once in `newPlayer()`, is what a fixture's ownership check compares against — the same index `map.dorms[].owner` already used for spawn placement.

**Files changed:**
- `src/state/fixtures.ts` (new), `tests/fixtures.test.ts` (new)
- `src/config/academy.ts` (`DormRoom.bed`, `ACADEMY_DORMS`, `ACADEMY_OBSTACLES`)
- `src/config/training-ground.ts` (`ObstacleKind` gains `"bed"`)
- `src/entities/Obstacles.ts` (bed drawing), `src/entities/RestedText.ts` (new)
- `src/state/maps.ts` (`validateMapBeds()`)
- `src/scenes/AcademyScene.ts` (`Player.owner`, `this.fixtures`, `useFixture()`, `movePlayers()`)
- `tests/maps.test.ts` (bed startup checks)
- `package.json` (`test` script)

**Links:** [PRD: Academy and Trials 04](../../docs/prds/completed/academy-and-trials-04-bed.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
