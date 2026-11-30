# Academy POC 01: boot and blank map — 2026-11-29
**What was built:** The game boots straight into `AcademyScene`, a flat 40×30 tile ground grid inside a 2 px boundary. Nothing else is on screen.

**Key decisions:**
- Map size lives in one place, `src/config/map.ts` (`TILE_SIZE` 16, `MAP_COLS` 40, `MAP_ROWS` 30). Later PRDs change the world size there without restructuring.
- Zoom is a whole number when the map fits the window at 1x or larger, so pixels stay crisp. Below 1x the zoom is fractional, so the map scales down and may soften. REQ-2 was amended to say exactly this, rather than forcing whole-number zoom and cropping the map (which would have clashed with REQ-3's "whole map visible").
- Grid lines and the boundary are drawn as 1 px and 2 px filled rectangles on whole-pixel positions, not stroked lines, so their edges do not blur.
- The placeholder `SampleScene` was deleted, not kept alongside, because its own comment said to replace it.

**Patterns introduced:**
- `src/config/` holds shared constants with no Phaser import. The map-size constant is the first.
- A scene that fits its camera to the viewport: `fitCamera(width, height)` runs on create and on `Phaser.Scale.Events.RESIZE`. The resize listener is removed on `SHUTDOWN`, so scene restarts do not stack listeners.

**Files changed:**
- `src/config/map.ts` (new): tile size and map dimensions.
- `src/scenes/AcademyScene.ts` (new): grid, boundary and camera fit.
- `src/main.ts`: scene list now `[AcademyScene]`.
- `src/scenes/SampleScene.ts` (deleted): placeholder scaffold.
- `docs/prds/academy-poc-01-boot-blank-map.md`: REQ-2 wording amended.

**Open and not verified:**
- No automated test framework exists in the project yet. Verification was typecheck, build and a manual browser check.
- A zero-size window (for example, minimised) makes `fitCamera` compute zoom 0 and call `setZoom(0)`. This is untested and unguarded.

**Links:** PRD `docs/prds/academy-poc-01-boot-blank-map.md`; overview `docs/prds/completed/academy-poc.md`; stack reference `references/documents/stack.md`.
