# Ground tiles: painting the field in Tiled

2026-12-07 · [PRD](../../docs/prds/completed/ground-tiles.md)

## What was built
An optional `ground` tile layer in Tiled, drawn in the game from the designer's field tileset, and a painted example Trial.

## Decisions
- Ground is a flat list of tile numbers on the map, for looks only, so no rule or check reads it beyond its size and range.
- It is baked into one texture per map, over the old flat ground, so unpainted tiles and their grid lines need no special case.
- The importer knows ground tiles by their tileset's file name, so they need no per-tile property.
- One error per sort of bad tile: a wrong stamp can cover a whole map.

## Watch for
- A Phaser object with no depth is at 0 and now hides under painted ground. The whelp did until its first frame.
- To see a scene without playing to it, temporarily put `AcademyScene` first in `src/main.ts`, force the Trial in `init` and screenshot headless Chromium; restore both files after.
