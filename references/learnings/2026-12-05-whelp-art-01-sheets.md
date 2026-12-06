# Whelp art 01: Real sheets, recoloured and sized — 2026-12-05
**What was built:** The whelp is drawn from the designer's Aseprite sheets instead of generated rectangles: 12 sheets (three stages by four directions) loaded and checked before the first scene, recoloured to the clan's colours and the player's join colour, at 32, 48 and 64 px, standing on the unchanged 12 px hitbox. It shows the walk-down pose (frame 0) only; facing and walking are Whelp art 02.

**Key decisions:**
- The sheets are decoded in plain browser code (`src/art/loadWhelpSheets.ts`: fetch, `Image.decode`, a canvas `getImageData`), not through Phaser's loader, into a store of RGBA frames (`src/state/whelp-sheets.ts`). That keeps the recolour, the sheet checks and the previews pure and testable in Node, and lets the previewer and the lobby preview read the same frames without a Phaser scene.
- Recolouring is by role colour, not by position: cyan is the join colour, the three yellows are the clan colour and two darker shades (kept shares 81% and 68%, the ratios the designer drew), the browns are the clan marking colour and a darker one. Black, the grey eyes and the half-transparent shadow are left. New art that uses these colours is recoloured with no code change.
- `WHELP_DRAWINGS` and `drawingFor` keep their shape; a drawing is now only a sheet stem (`welp`, `fledgling`, `integrum`), so the male fallback, `validateArt`, the previewer's subject list and their tests carry over. The generated rectangle drawings and `partRects` are gone.
- The sprite's origin is its bottom centre, placed at the hitbox's bottom (`FEET_OFFSET`). The effect glow is sized to the hitbox plus `GLOW_PX`, not to the much larger art.
- `whelpRects` (used by the lobby preview and the previewer) now shrinks or grows the recoloured frame by taking the commonest opaque colour of the source pixels each target pixel covers, so a one-pixel outline survives a shrink. A preview box is smaller than the art, so previews are not a whole-number scale.
- The exports in `public/art/whelp` were written by a script in Aseprite's JSON array format, because Aseprite was not available. Only the Welp's down walk is the designer's own drawing; the other eleven are stand-ins in its palette and are replaced by overwriting the two files. A second pass redrew the left and right sheets of all three stages as real profiles (a muzzle with a nose, a short tail, a wider body and legs with toes that stride, left mirrored from right); the Welp's up view is still the designer's down drawing with the face removed.

**Patterns introduced:**
- `recolour`, `shade` and `frameRects` in `src/state/whelp-recolour.ts`, all pure over RGBA bytes.
- `sheetProblem`, `requiredSheets` and the frame store in `src/state/whelp-sheets.ts`; `loadWhelpSheets(base)` in `src/art/`, awaited in `src/main.ts` (and `src/preview/main.ts`) before anything draws, with a failure written into the page naming the file.
- `tests/whelp-sheets-fixture.ts` reads the shipped PNGs in Node (a small PNG reader), so tests run on the real art.

**Files changed:** `src/config/whelp-art.ts` (rewritten), `src/entities/Whelp.ts`, `src/entities/WhelpPreview.ts`, `src/state/whelpArt.ts`, `src/main.ts`, `src/preview/main.ts`; new `src/art/loadWhelpSheets.ts`, `src/state/whelp-recolour.ts`, `src/state/whelp-sheets.ts`, `tests/whelp-recolour.test.ts`, `tests/whelp-sheets-fixture.ts`; `tests/whelp-art.test.ts` and `tests/art-check.test.ts` updated; the sources in `art/whelp/` and the exports in `public/art/whelp/`; `references/documents/stack.md` (a Whelp art section).

**Links:** PRD `docs/prds/completed/whelp-art-01-sheets.md`; the next slice `docs/prds/whelp-art-02-walking.md`; the earlier placeholder drawings `2026-12-02-growth-stages-03-art.md`; the previewer.
