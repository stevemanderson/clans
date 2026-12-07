# PRD: Welp side and back walks

Status: completed. 2026-12-07
### Problem
The designer has drawn a new side walk (8 frames, facing left) and a new back walk (with a tail) for the Welp. The game still shows the script-made stand-ins, and every walk is fixed at 4 frames.

### Goal
The Welp walks left, right and up with the designer's drawings.

### Users & Roles
- **Player:** sees the new walks. **Designer:** can draw a walk longer than 4 frames.

### Scope
In scope: the two new drawings, walks of more than 4 frames, a right walk mirrored from the left, and the one new shade in the side drawing.
Out of scope: Fledgling and Integrum sheets, the walk down, monsters (still 4 frames), and the tree, stump and field tiles (their own PRDs).

### Requirements
- **REQ-WS-1:** `L_Base_Walk_LR` replaces the Welp's left walk and `Welp_L_Base_Walk_Up` its up walk: sources in `art/whelp/`, exports in `public/art/whelp/`.
- **REQ-WS-2:** A whelp walk plays every frame its sheet holds, 4 or more. The step stays `WALK_FRAME_PX`, so an 8-frame walk is one cycle every 48 px.
- **REQ-WS-3:** The Welp's right walk is its left walk mirrored in code, set on the drawing, so a new left export changes both. The old Welp right files are removed. Fledgling and Integrum keep their own right sheets.
- **REQ-WS-4:** The side drawing's middle shade `#b6ac4c` is recoloured with the clan, as the other yellows are.
- **REQ-WS-5:** Gear sheets still match the whelp's frame count for each stage and direction. The `example-cap` stand-ins are regenerated.

### Edge Cases & Constraints
- A sheet with fewer than 4 frames still stops the game at startup, with the file named.
- Turning from a side walk partway through its cycle to a 4-frame walk wraps the step; it never asks for a missing frame.
- Real gear drawn for the Welp facing right is drawn as it is, not mirrored.
- The side view shows no ears or markings in brown, so the marking colour does not appear in it. That is the drawing.

### Acceptance Criteria Per Requirement
- REQ-WS-1: test of the exported sizes and frame counts (left 8, up 4); manual check walking each way.
- REQ-WS-2: test that the frame cycles through 8 for the Welp's left walk and 4 for its down walk.
- REQ-WS-3: test that each right frame is the left frame flipped.
- REQ-WS-4: test that no `#b6ac4c` pixel is left after recolouring.
- REQ-WS-5: the gear checks pass at startup and in tests.

### Where to start
- `src/config/whelp-art.ts`: `DrawingDef`, `WHELP_WALK_FRAMES` (becomes the minimum), `SHEET_COLORS`.
- `src/state/whelp-sheets.ts`: `requiredSheets`, `sheetProblem`, the frame store.
- `src/art/loadSheet.ts` (`loadFrames`), `loadWhelpSheets.ts`, `loadGearSheets.ts`.
- `src/state/whelpWalk.ts` (`walkFrame`), `src/entities/Whelp.ts` (`syncLook`, `ensureSpriteTexture`).
- `src/state/whelp-recolour.ts`, `scripts/make-gear-sheets.mjs`.
