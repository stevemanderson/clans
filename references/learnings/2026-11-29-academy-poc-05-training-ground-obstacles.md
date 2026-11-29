# Academy POC 05: training ground obstacles — 2026-11-29
**What was built:** The Academy map has a set of one-tile obstacles (walls, trees, rocks) placed from one list in `src/config/training-ground.ts`. The whelp cannot pass through them, and it slides along one it runs into. Layout checks run at scene start, and a first `npm test` covers the rules.

**Key decisions:**
- The obstacle list is the one map definition. Obstacles are data, so changing the layout needs no code change (REQ-15). The "training ground area" is the whole Academy map for now; there is no separate area rectangle.
- Layout errors fail at startup. `validateObstacles()` in `src/state/obstacles.ts` throws on an out-of-map tile, two obstacles on one tile, an obstacle on the spawn tile, or an open tile that the spawn can't reach (flood fill). This is the PRD's "build error", enforced at runtime, as the whelp's spawn check already is.
- Collision is pure state. `boxHitsBlockedTile()` tests the whelp's 12 px box against blocked tiles, and touching an edge does not count. The whelp can stand flush against an obstacle.
- Movement moves one axis at a time, in 1 px pieces, and stops at the first blocked piece. A diagonal into a wall therefore slides along it instead of stopping dead. Stopping can leave the whelp up to 1 px short of the edge when a frame's distance is fractional.
- Obstacles draw at depth 5, under the whelp (10) and over the ground (0). They are added to the HUD camera's ignore list, as the map rule requires.
- No test framework was added. `npm test` bundles `tests/obstacles.test.ts` with esbuild, which Vite already brings in, and runs it under Node. It needs no new dependency; a runner such as Vitest would be the next step if the suite grows.

**Patterns introduced:**
- `src/config/training-ground.ts`: an `ObstacleKind` union and an `ObstaclePlacement` list. No Phaser import.
- `src/state/obstacles.ts`: `createBlockedTiles`, `validateObstacles` and `boxHitsBlockedTile`. Blocked tiles are a `Set` keyed `"col,row"`.
- `Blocked` predicate (`src/state/movement.ts`): the scene passes a "does this position collide" function into `Whelp.move()`, so the movement rules stay pure and testable.
- `src/entities/Obstacles.ts`: one generated 16 px texture per kind, guarded by `textures.exists`, the same pattern as the whelp sprite.

**Files changed:**
- `src/config/training-ground.ts` (new): obstacle kinds and the placeholder layout.
- `src/state/obstacles.ts` (new): blocked-tile set, layout validation, box-versus-tile overlap.
- `src/entities/Obstacles.ts` (new): obstacle images and placeholder art.
- `src/state/movement.ts`: `nextPosition()` takes an optional `isBlocked`, and moves per axis in 1 px pieces.
- `src/entities/Whelp.ts`: `move()` takes the `isBlocked` predicate.
- `src/scenes/AcademyScene.ts`: validates the layout, builds the obstacles and the blocker, and updates the HUD ignore list.
- `tests/obstacles.test.ts` (new) and `package.json`: the `test` script.
- `.gitignore`: `tests/.build/`.

**Verified:**
- `npm test`: 11 checks pass. They cover the four layout errors, every obstacle blocking, a stop flush at a wall's edge, a diagonal sliding along it, and walking around its east end.
- `npm run build` passes.
- Steve checked it in the browser.

**Open and not verified:**
- The placeholder layout has not been playtested for feel.
- The test covers the scene's collision predicate, not the Phaser scene itself. Obstacle rendering and the HUD camera ignore list are checked only by the browser check.
- Stopping 1 px short of an edge is accepted for now. If it looks wrong, snap the final piece to the edge instead.

**Links:** PRD `docs/prds/academy-poc-05-training-ground-obstacles.md`; previous entry `2026-11-29-academy-poc-04-hud.md`; stack reference `references/documents/stack.md`.
