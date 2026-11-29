# Academy POC 04: HUD — 2026-11-29
**What was built:** A bottom status strip shows the whelp's HP (bar and "HP n / max"), level ("Lv n") and an XP bar, with a placeholder portrait square on the left. The strip is drawn by its own camera at screen scale, so it never zooms with the map, and the map is fitted to the area above it, so the strip never covers the whelp.

**Key decisions:**
- **Two cameras, not a fixed container.** A `setScrollFactor(0)` container still zooms with the main camera. The HUD camera stays at zoom 1, so the strip is measured in screen pixels. Each camera ignores the other's objects: the main camera ignores the HUD, and the HUD camera ignores the map and whelp.
- **The map camera stops above the strip.** Its viewport is the screen minus the strip height, so the whelp can never be under the HUD (PRD REQ-14). This changes how PRD 01's fit works: the map fits the area above the strip, not the full window.
- **Strip height is a share of the viewport, clamped.** 18% of the height, between 44px (small phones, text still fits) and 120px (large screens). Placeholders in `src/config/hud.ts`.
- **HUD values are a pure function of state.** `hudModel()` in `src/state/hud.ts` turns `WhelpStats` into text and 0–1 fractions. The entity redraws only when the model changes, and the scene reads it every frame, so a state change shows within the same frame.
- **XP needs a next-level value the PRD didn't give.** `WHELP_XP_TO_NEXT_LEVEL` (100) is a placeholder in `src/config/whelp.ts` until PRD 08 sets thresholds.
- **Bars always draw a track.** An empty bar shows as an empty track, not as missing. Fills round up, so any progress above zero shows at least one pixel.

**Patterns introduced:**
- `Hud` (`src/entities/Hud.ts`): a Phaser object over pure state. It exposes `objects` for camera ignore lists, `layout(width, height)` on create and resize, and `update(stats)` each frame. New readouts go in its `redraw`.
- A camera-ignore rule: any new map-space object must be added to the HUD camera's ignore list in `AcademyScene`, or the HUD camera draws a copy on the strip. This is noted in the code. A later PRD that adds map objects must follow it.
- `stripHeight(viewportHeight)` in `src/state/hud.ts` is the single source of the strip size, used by both the scene (map area) and the HUD (drawing).

**Files changed:**
- `src/config/hud.ts` (new): strip ratio and min/max height.
- `src/state/hud.ts` (new): `stripHeight`, `HudModel`, `hudModel`.
- `src/entities/Hud.ts` (new): the strip's drawing and update.
- `src/config/whelp.ts`: `WHELP_XP_TO_NEXT_LEVEL`.
- `src/scenes/AcademyScene.ts`: two cameras, `layout()` for create and resize, map camera fitted above the strip, HUD update each frame.
- `references/documents/stack.md`: decisions section records the two-camera rule.

**Verified:**
- `npm run typecheck` and `npm run build` pass.
- A scratch browser harness (kept outside the repo; the project has no test framework) ran 15 checks on headless Chromium against a build with a debug hook: HUD text and bars on load, HP and XP changes within two frames, HP 0 and XP 0 as empty bars with numbers, whelp at the map corner, and map area above the strip at 1280×800, 390×844 and 800×360. All passed.
- A code review (`/code-review medium --fix`) found three nits. They were fixed: fills round up, the map height is clamped to at least 1px, and the camera-ignore rule is commented. One earlier review run checked the wrong repo and was discarded.

**Open and not verified:**
- The XP threshold (100) is a placeholder until PRD 08.
- The strip's text and bar sizes are tuned by eye from screenshots; no playtest yet.
- No automated tests in the repo; the harness lives in the agent's scratch area, not in git.

**Links:** PRD `docs/prds/academy-poc-04-hud.md`; previous entry `2026-11-29-academy-poc-02-player-placeholder-sprite.md`; visual reference `references/documents/visual-references.md` (Secret of Mana strip); stack reference `references/documents/stack.md`.
