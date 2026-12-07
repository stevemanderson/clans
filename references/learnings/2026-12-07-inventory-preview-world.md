# Inventory preview, slice 2: gear on the whelp in the world

Date: 2026-12-07. PRD: `docs/prds/completed/inventory-preview.md` (REQ-PREVIEW-8, and the sheet check of REQ-PREVIEW-7). Slice 1 is [the inventory page](2026-12-06-inventory-preview.md).

## What was built
- **Gear is drawn into the whelp's texture**, not as extra sprites. `dressFrame` (`state/gear.ts`) clears hidden parts from the recoloured frame, then draws each `gearLayers` layer from the same direction and walk step of its sheet. Gear cannot fall out of step, and depth, flashes, tints and hiding a downed whelp need no extra code.
- The texture key is the whelp's key plus the stage and `gearKey(layers)`. `Whelp.syncLook` compares the worn items by reference each frame, so an unchanged whelp does no work.
- **Gear sheets**: `public/art/gear/<drawing>-<stage>-walk-<dir>.png` and `.json`. `GEAR_DRAWINGS` lists the stages each drawing has. `art/loadGearSheets.ts` loads them before the first scene, and `gearSheetProblem` refuses a sheet whose frame count, frame size or tags differ from the whelp's, naming the item.
- **Placeholders are for the inventory page only** (Steve, 2026-12-07). They are fixed blocks placed for a front view, so on a turning, walking whelp they looked wrong (leggings and boots together read as a hat). The world shows only gear with a drawing.
- **Hidden parts are boxes per direction** (`DrawingDef.parts[tag][direction]`); the preview uses `down`.
- `example-cap`, worn by the Leather cap, is a script-made stand-in (`scripts/make-gear-sheets.mjs`). Re-run it if the whelp sheets are re-exported, or overwrite the files with real art.

## Adding real gear art
Export four sheets per stage with the whelp's own canvas and tags, add the drawing and its stages to `GEAR_DRAWINGS`, and name it in the item's `overlay`. No code change.
