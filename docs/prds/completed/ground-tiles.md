# PRD: Ground tiles: painting the field in Tiled

Status: completed. 2026-12-07
### Problem
The designer has drawn a field tileset (24 tiles of 16 px: grass, a scalloped patch and a smooth patch). Every map's ground is one flat colour with grid lines.

### Goal
The designer paints the ground of a Trial in Tiled with these tiles, and the game shows it.

### Users & Roles
- **Player:** sees painted ground. **Designer:** paints it.

### Scope
In scope: a `ground` tile layer in Tiled, drawing it in the game, and a painted example Trial.
Out of scope: the Academy and the written Trials, automatic edge placement (Tiled terrain brush), ground that blocks or slows, and animated tiles.

### Requirements
- **REQ-GROUND-1:** The tileset source is in `art/ground/` and its export in `public/art/ground/`, loaded and checked before the first scene.
- **REQ-GROUND-2:** A map may give each tile one ground tile or none. Ground is for looks only: it changes no rule.
- **REQ-GROUND-3:** The game draws painted ground under everything else. An unpainted tile looks as it does now. Painted tiles show no grid lines.
- **REQ-GROUND-4:** In Tiled, ground is painted on an optional tile layer named `ground` from a new tileset, `field`. The importer writes it to the Trial. A tile from another tileset, a flipped or turned tile, or a wrong layer type is an error naming the file and tile.
- **REQ-GROUND-5:** The example Trial is painted: grass everywhere, with one patch of each kind.

### Edge Cases & Constraints
- A map with no `ground` layer imports and looks as before.
- The ground is drawn once when the map starts, not every frame.
- The field tiles are lighter than today's ground. The placeholder obstacles stay as they are on top of it.
- The set has no inner corners, so a patch is a rectangle of the drawn edge pieces, not a free shape.

### Acceptance Criteria Per Requirement
- REQ-GROUND-1: test of the export's size; the game boots.
- REQ-GROUND-2: test of the map check: a wrong length or an unknown tile is refused.
- REQ-GROUND-3: manual check in the example Trial and in the Academy.
- REQ-GROUND-4: importer tests: a painted map, an unpainted one, and each error.
- REQ-GROUND-5: the example map imports; manual check in the game and in Tiled.

### Open Questions
- Only the example Trial is painted. Assumed you paint the others in Tiled.

### Where to start
- `src/config/maps.ts` (`MapDef`), `src/state/maps.ts` (`validateMap`).
- `src/state/tiled-import.ts` (`readTerrain`, `layerNamed`, the writer).
- `src/scenes/AcademyScene.ts` (`drawMap`).
- `src/art/loadPropArt.ts` and `maps/props.tsx` as the patterns to copy.
