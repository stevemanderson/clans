# PRD: Academy POC 02 — Player and placeholder whelp

Status: completed. 2026-11-29

### Problem
The Academy is empty, so there's nothing to control or judge the feel of. The player needs a whelp on the map.

### Goal
A single whelp appears on the Academy map at a fixed spawn point, drawn as a placeholder sprite, with its starting stats held in game state.

### Users & Roles
- **Player:** sees a whelp they will control.
- **Developer:** needs one player entity with stats that later PRDs read.

### Product Fit
Introduces the whelp, the central character of the game. Its stage name "Whelp" is a placeholder and lives in one constant.

### User Journeys Affected
Extends "Open game, arrive in the Academy": the whelp is now on the map at arrival.

### Scope
**In scope:** one whelp entity; a placeholder sprite (a coloured pixel shape or a simple generated sprite); a spawn point; starting stats (HP, level 1, XP 0); the stage label constant.
**Out of scope:** movement (PRD 03), HUD display (PRD 04), combat or XP changes (later PRDs).

### Requirements
- **REQ-5:** One whelp is placed on the map at a spawn point defined by a constant.
- **REQ-6:** The whelp uses a placeholder sprite that reads clearly as a small character against the grass grid.
- **REQ-7:** The whelp holds starting stats in one place: max HP, current HP, level 1, XP 0. The stage label "Whelp" is a constant.
- **REQ-8:** The whelp draws above the map and does not get hidden by tiles.

### Edge Cases & Constraints
- The spawn point must lie inside the map bounds; a constant outside them is a build error, not a silent failure.
- Placeholder art stays swappable: changing the sprite changes one file or one constant.

### Acceptance Criteria Per Requirement
- **REQ-5:** On load, the whelp is visible at the spawn point. Changing the constant moves it.
- **REQ-6:** At window size, the sprite is clearly visible and its edges are crisp.
- **REQ-7:** Read the whelp's state in code: max HP, current HP, level 1 and XP 0 are present. Changing the label constant changes its label.
- **REQ-8:** Placed over a grass tile, the whelp is drawn in front of it.

### Open Questions
- Starting HP and spawn position are placeholders. Playtesting will tune them.
