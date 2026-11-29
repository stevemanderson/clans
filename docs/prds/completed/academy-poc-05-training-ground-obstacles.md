# PRD: Academy POC 05 — Training ground obstacles

Status: completed. 2026-11-29

### Problem
The Academy is an open field, so movement has no shape. The training ground needs obstacles so the whelp has to move around things.

### Goal
The Academy has a defined training ground with obstacles (walls, trees, rocks) that block movement.

### Users & Roles
- **Player:** navigates around obstacles while exploring.
- **Developer:** can place obstacles in the map from one data source.

### Product Fit
Gives the free-roaming world its first physical layout, which the later combat areas depend on.

### User Journeys Affected
Extends "Move around the training ground" in the POC overview: the ground now has obstacles to navigate.

### Scope
**In scope:** obstacle tiles on the map (placeholder art); collision so the whelp cannot pass them; one training ground area inside the Academy.
**Out of scope:** creatures (PRD 06); other territories.

### Requirements
- **REQ-15:** The training ground contains obstacles placed from one map definition.
- **REQ-16:** The whelp cannot move through obstacles, and can walk around them in every open direction.

### Edge Cases & Constraints
- An obstacle placed on the spawn point is a build error, not a silent overlap.
- The whelp can reach every open cell from the spawn point (no walled-off pockets, unless intended).

### Acceptance Criteria Per Requirement
- **REQ-15:** Change the map definition: the obstacles move with it, with no code change.
- **REQ-16:** Walk into each obstacle type: the whelp stops at its edge and can go around it.

### Open Questions
- Obstacle layout is a placeholder; the designer can draw the real one later.
