# Welp side and back walks

2026-12-07 · [PRD](../../docs/prds/completed/welp-side-and-back.md)

## What was built
The designer's 8-frame side walk and tailed back walk for the Welp. A whelp walk now plays every frame its sheet holds, and the Welp's right walk is its left one mirrored at load.

## Decisions
- The frame count comes from the loaded sheet (`whelpFrameCount`), not from config. Monsters still play 4.
- A mirrored walk is built in the frame store (`setMirroredFrames`), so drawing, recolour and gear code need no special case. Only the checks that read a sheet's JSON do (`sourceStem`, `mirroredSheetJson`).
- `scripts/make-gear-sheets.mjs` keeps its own `MIRROR_RIGHT` list; change it with `DRAWINGS`.

## Watch for
- A new drawing from the designer may use a shade the recolour does not know, which then stays yellow on every clan. Count the sheet's colours against `SHEET_COLORS` before exporting.
- The designer's `.aseprite` files from this batch have compressed pixel data with an incomplete ending. Read them with a streaming decompressor; the pixels are all there.
