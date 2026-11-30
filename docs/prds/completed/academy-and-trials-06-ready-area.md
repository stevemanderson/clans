# PRD: Academy and Trials 06: Ready area

Status: completed. 2026-11-30

### Problem
The front door is only a gap in the wall. The group has no way to show it is ready to go out together.

### Goal
The front door has a marked ready area. A whelp standing in it is ready, and its HUD strip says so. This slice only marks readiness. Slice 07 opens the Trial select menu when everyone is ready.

### Users & Roles
- **Players:** walk into the ready area to show they're ready, and see at a glance who is still missing.

### Product Fit
Slice 06 of `academy-and-trials.md`. It is the gathering step of the core loop.

### User Journeys Affected
Adds the ready step to **Academy and Trials: the core loop**.

```mermaid
stateDiagram-v2
    [*] --> NotReady
    NotReady --> Ready: whelp enters the ready area
    Ready --> NotReady: whelp leaves the ready area
```

### Scope
**In scope:**
- A ready area inside the front door, in the Academy config: a rectangle of tiles, large enough for four whelps, drawn with a placeholder floor mark.
- A whelp is ready while its centre is on a ready-area tile.
- Each HUD strip shows a ready mark (placeholder: the word READY) while its whelp is ready.
- The startup check: the ready area is reachable from every dorm room and has no obstacles on it.

**Out of scope:**
- The Trial select menu and what happens when everyone is ready (slice 07).

### Requirements
- **REQ-80** The front door has a ready area. A whelp standing in it is ready, and its HUD strip shows it. A whelp that leaves the area is no longer ready.

### Edge Cases & Constraints
- **An unplugged joystick** leaves its whelp where it stands. If it stands in the area, it stays ready.
- **The ready mark fits the compact HUD strip** that four players get on a narrow screen.
- **State:** the ready flags are plain state worked out each frame from the whelps' tiles, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-80:** Walk whelp 1 into the ready area: its strip shows READY, and whelp 2's doesn't. Walk whelp 1 out: the mark goes. With four players on a narrow window, the mark still fits each strip. A unit test covers the ready rule at the edge of the area.

### Open Questions
- **The ready mark's look** is a placeholder.

### Where to start
- `src/config/academy.ts:54` `ACADEMY_FRONT_DOOR` (slice 03): put the ready-area rectangle beside it, on the open tiles just inside the door. Add a `readyArea?` field to `MapDef` in `src/config/maps.ts:35`, next to `frontDoor`, and set it in the `ACADEMY` entry at `:77`. Update the "does nothing yet (slice 06…)" comments at `academy.ts:53` and `maps.ts:34`.
- `src/state/maps.ts:26` `validateMapDoors()` and `:79` `validateMap()`: add the ready-area checks (no obstacle on any of its tiles, inside the map), naming the map as the door checks do. `validateObstacles()` already proves every open tile is reachable from the start, so reachability from the dorms follows once the area is open.
- `src/state/maps.ts:93` `allInZone()` and `src/state/players.ts:36` `tileOf()`: the zone test and the whelp's tile, the model for the ready rule. New `src/state/ready.ts` with `tests/ready.test.ts`, and add the test to the `test` script in `package.json`.
- `src/scenes/AcademyScene.ts:665` `updateHud()`: works out each whelp's ready flag and passes it to its strip. `:704` draws the door tiles' placeholder floor colour; draw the ready-area mark beside it.
- `src/state/hud.ts:37` `HudModel` and `:48` `hudModel()`: add the ready flag, with a short form for the compact strip (`isCompactSlot()` at `:32`). `src/entities/Hud.ts:64` `update()`, `:74` `redraw()` (compact layout at `:97`) and `:165` `sameModel()`: show the mark and compare it.
