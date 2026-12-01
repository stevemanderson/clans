# Academy and Trials 06: Ready area — 2026-11-30

**What was built:** The Academy's front door has a ready area: a 6-tile rectangle of open hallway floor just inside the door (`ACADEMY_READY_AREA`, `src/config/academy.ts`), wide enough for all four whelps. A whelp is ready whenever its centre tile sits in that area, worked out each frame from its position (`isReady()`, new `src/state/ready.ts`). Each HUD strip shows a placeholder READY badge while its own whelp is ready, and drops it the instant the whelp steps out. The startup check proves the area sits inside the map and carries no obstacle; reachability from every dorm follows from the existing flood-fill once the area is open.

**Key decisions:**
- The ready area is one more named zone on `MapDef` (`readyArea?`), alongside `frontDoor` and `doorTiles` — not folded into either, since it has its own rule (continuous "is my whelp standing here right now", not `allInZone`'s whole-group-together test used by door tiles).
- `isReady()` deliberately does not reuse `allInZone()`: a door tile needs every whelp together to fire once, but readiness is per-whelp and re-evaluated every frame from one whelp's own tile, so it is its own one-tile membership test in `state/ready.ts`.
- `hudModel()` and `HudStrip.update()` gained a `ready` parameter appended after the existing `compact` one, keeping every pre-existing call site (`camera.test.ts`, `xp.test.ts`) working unchanged with its default `false`.
- The READY badge is drawn as its own small corner graphic in `HudStrip`, not folded into the two existing text rows — so it never competes with the HP/level layout math, and its font shrinks independently to fit even the compact (four-player, narrow-screen) slot width.

**Patterns introduced:**
- `src/state/ready.ts`: `isReady(tile, readyArea)`, a one-tile membership test against an optional zone list. No Phaser import; `tests/ready.test.ts` covers the rule at the area's edge.
- `MapDef.readyArea` (`src/config/maps.ts`): an optional named zone list, the second one after `frontDoor`/`doorTiles`, checked at startup by a new `validateReadyArea()` in `state/maps.ts` (inside the map, no obstacle on any tile).

**Files changed:**
- `src/state/ready.ts` (new), `tests/ready.test.ts` (new)
- `src/config/academy.ts` (`ACADEMY_READY_AREA`), `src/config/maps.ts` (`MapDef.readyArea`, `ACADEMY.readyArea`)
- `src/state/maps.ts` (`validateReadyArea()`)
- `src/state/hud.ts` (`HudModel.ready`, `hudModel()`)
- `src/entities/Hud.ts` (READY badge, `update()`, `sameModel()`)
- `src/scenes/AcademyScene.ts` (`updateHud()`, ready-area floor mark in `drawMap()`)
- `tests/maps.test.ts` (ready-area startup checks), `tests/camera.test.ts` (ready model checks)
- `package.json` (`test` script)

**Links:** [PRD: Academy and Trials 06](../../docs/prds/completed/academy-and-trials-06-ready-area.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
