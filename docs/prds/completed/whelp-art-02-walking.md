# PRD: Whelp art 02: Facing and walking

Status: completed. 2026-12-05
### Problem
After [Whelp art 01](whelp-art-01-sheets.md) the whelp shows one still pose. The designer drew a four-frame walk for each of four directions, and the game uses none of them.

### Goal
The whelp faces the way it moves and plays its walk as it goes, standing still on the idle pose when it stops.

### Users & Roles
- **Player:** sees the whelp turn and walk. **Designer:** sees every sheet used.

### Product Fit
Part of the art pipeline in `references/documents/stack.md`. It reverses the earlier decision to leave the whelp static until real art exists, which has now happened. The frame is picked by distance walked, not by time, so a slow, frozen or hasted whelp steps at the right pace.

### User Journeys Affected
None change.

### Scope
In scope: a facing rule, a frame-by-distance rule, drawing the right sheet and frame, and keeping both through a stage change.
Out of scope: attack, hurt and death animations, diagonal sheets, and monsters (the [Drupal](drupal-art.md) reuses the frame rule from here).

### Requirements
- **REQ-WB-1:** A pure function `facingFor(move, previous)` returns `down`, `up`, `left` or `right` from the frame's movement direction: the larger axis wins, an exact tie keeps `previous`, and no movement keeps `previous`. A new whelp faces `down`, as the aim does (`state/aim.ts`).
- **REQ-WB-2:** A pure function `walkFrame(distancePx)` returns the frame, 0 to 3, from the distance walked: a new frame every `WALK_FRAME_PX` (a constant in `config/whelp.ts`, placeholder 6 px) cycling through the 4 frames. The whelp keeps the distance it has walked.
- **REQ-WB-3:** While the whelp is not moving this frame (no input, blocked on every axis, down, stalled or charging a skill, its pad unplugged, or in a menu) it shows frame 0 of its facing, the idle pose, and the distance walked resets. Moving is judged by where the whelp really went after collision, so a whelp pushing on a wall stands still, and one sliding along a wall faces the slide.
- **REQ-WB-4:** The whelp shows the sheet for its stage and facing at that frame, recoloured as in slice 01 and cached by the same key plus direction and frame. All four directions and four frames of each stage are checked at startup (slice 01 REQ-WA-2).
- **REQ-WB-5:** A stage change keeps the facing and the frame, so a whelp does not snap to idle on level-up. A respawn faces `down`.
- **REQ-WB-6:** The facing follows movement only, not the aim or the attack. (See Open Questions.)
- **REQ-WB-7:** No per-frame allocation: textures are made on first use and the sprite only calls `setTexture` when the key changes.

### Edge Cases & Constraints
- Frozen or hasted: the frame rule follows distance, so a frozen whelp steps slowly and stops at zero speed.
- Diagonal movement: the larger axis picks the sheet; an exact diagonal keeps the previous facing.
- A guest seat and a character seat behave the same; nothing here is saved.
- The Left sheet is its own file, not the Right mirrored in code.
- The first walk through a new direction makes its textures once, in the frame it is first seen; with all four frames of a direction made together this is at most four small textures.

### Acceptance Criteria Per Requirement
- REQ-WB-1: table test of `facingFor`: each axis, both signs, a diagonal tie, zero move, and a previous facing kept.
- REQ-WB-2: test of `walkFrame`: 0 up to just under `WALK_FRAME_PX`, then 1, 2, 3, then back to 0; a distance of 0 is frame 0.
- REQ-WB-3: test of the update step: not moving resets the distance and shows frame 0; manual check against a wall.
- REQ-WB-4: manual check that each direction shows its own sheet; a test that the texture key includes direction and frame.
- REQ-WB-5: manual check across a level that crosses 10 and 25, while walking left.
- REQ-WB-6: manual check: swinging the claw while standing does not turn the whelp.
- REQ-WB-7: manual check with several players on a laptop with no GPU: the frame rate is unchanged against slice 01.

### Open Questions
- Should the whelp face its aim while attacking? Assumed no. It needs a swing pose to look right, and none is drawn.
- `WALK_FRAME_PX` of 6 px: the walk speed is 6 px per speed point, so a Welp at base speed (60 px/s) steps every 100 ms, the frame time of the designer's sheets. Settled after a live check; a faster whelp steps faster, a frozen one slower.

### Where to start
- `src/entities/Whelp.ts` `move()` is where the direction and the new position are known; keep the facing and distance there. `Whelp.ts:106` `syncLook` already swaps texture on a stage change; extend its key to direction and frame.
- New pure functions in `src/state/` (a `whelpWalk.ts` file) with `tests/whelp-walk.test.ts`. Model: `src/state/aim.ts` (its facing default) and `tests/stage.test.ts`.
- `src/config/whelp.ts`: add `WALK_FRAME_PX` beside `WHELP_PX_PER_SPEED_POINT`.
- The texture cache and recolour are from slice 01; add direction and frame to its key.
