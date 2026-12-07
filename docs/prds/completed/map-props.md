# PRD: Map props: the dead tree and the stump

Status: completed. 2026-12-07
### Problem
The designer has drawn a dead tree (96 by 132 px) and a stump (64 by 32 px). Maps can only hold obstacles one 16 px tile in size, drawn under every whelp and creature.

### Goal
A map can hold the dead tree and the stump at their drawn size, placed in Tiled, and a whelp can walk behind the tree.

### Users & Roles
- **Player:** walks around and behind the props. **Designer:** places them in Tiled and sees them there as they will look.

### Scope
In scope: a "prop" (a drawing larger than a tile that blocks only some tiles), the two props, draw order, placing them in Tiled, and one of each in the example Trial.
Out of scope: changing the small 16 px tree, adding props to the Academy or the written Trials, breaking or interacting with props, and the field tiles (their own PRD).

### Requirements
- **REQ-PROP-1:** A table of prop kinds in config gives each its image, the tiles it blocks and where those tiles sit in the image. The dead tree blocks 3 tiles by 1 at its roots. The stump blocks 4 by 2, its whole canvas.
- **REQ-PROP-2:** A map may list props, each a kind and the tile at the top left of its blocked tiles. A blocked prop tile behaves as an obstacle does, for movement, arrows, sight, roaming and the map checks.
- **REQ-PROP-3:** Whelps, creatures, minions and props are drawn in order of where they stand: one further down the screen is drawn over one further up. So a whelp above the tree's roots is hidden by the tree, and one below them is in front of it.
- **REQ-PROP-4:** The tree's shadow is drawn on the ground, under everyone, at the drawing's half opacity.
- **REQ-PROP-5:** Health bars, effects in flight and the HUD stay above props, so a creature behind the tree can still be found.
- **REQ-PROP-6:** In Tiled, props are placed on an object layer named `props` from a new tileset showing each drawing. The importer moves a prop to the nearest tile and writes it to the Trial. An unknown prop is an error naming the file and tile.
- **REQ-PROP-7:** The example map has one dead tree and one stump.
- **REQ-PROP-8:** The sources are in `art/props/` and the exports in `public/art/props/`, loaded and checked before the first scene.

### Edge Cases & Constraints
- A prop's drawing may reach past the map's edge; its blocked tiles may not.
- Blocked tiles may not overlap an obstacle, another prop, the start or a creature, and may not wall off any floor. Drawings may overlap.
- Pixels are never scaled.
- Whelps and creatures now overlap each other by position too. Today a whelp is always drawn over a creature.
- A map with no `props` layer imports as before.

### Acceptance Criteria Per Requirement
- REQ-PROP-1, 2: tests of the blocked tiles for each kind, and of each map check against a prop.
- REQ-PROP-3, 5: test of the draw order rule; manual check walking round the tree as a Welp and an Integrum.
- REQ-PROP-4: test of the exported shadow's opacity; manual check.
- REQ-PROP-6: importer tests: a placed prop, one off the grid, an unknown one and a wrong layer type.
- REQ-PROP-7: the example map imports and the Trial plays.
- REQ-PROP-8: test of the exported sizes; the game boots.

### Open Questions
- Only the example Trial gets the props. Assumed you place them elsewhere yourself in Tiled.

### Where to start
- `src/config/training-ground.ts` (`ObstaclePlacement`), `src/config/maps.ts` (`MapDef`).
- `src/state/obstacles.ts` (`createBlockedTiles`, `validateObstacles`), and their callers in `state/maps.ts`, `state/trials.ts`, `scenes/AcademyScene.ts`.
- `src/state/tiled-import.ts` (`readTerrain`, `readMarkers`, the writer), `maps/clans.tsx`, `maps/example.tmj`.
- `src/entities/Obstacles.ts`; the depths in `entities/Whelp.ts` and `entities/Creature.ts`.
- `src/art/loadSheet.ts` as the pattern for loading before the first scene.
