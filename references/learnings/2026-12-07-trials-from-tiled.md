# Trials from Tiled

Date: 2026-12-07. PRD: `docs/prds/completed/trials-from-tiled.md`. How to use it: [Making a Trial in Tiled](../documents/trials-in-tiled.md).

## What was built
- **The conversion is pure** (`state/tiled-import.ts`): file text in, Trials or error messages out. `scripts/trials-maps.ts` reads `maps/`, and the import script and the staleness test share it.
- **The game's checks are called per tile**, so each error can name its layer and tile and several are reported at once. `validateTrials` then runs on the finished Trial.
- `TRIALS` is `HAND_TRIALS` then `IMPORTED_TRIALS`. A test about the written Trials (their count, restock or rewards) uses `HAND_TRIALS`, since an imported one may have no restock.
- An external `.tsx` tileset is XML, read with a small pattern for each tile's `kind`, with no package.
- **The tileset PNG is written uncompressed by hand** (`state/tileset.ts`), because compressed bytes can differ between the host's Node and the container's.
- A painted layer other than `obstacles` and `markers`, and a `.tmx` in `maps/`, are errors, so work is never skipped without a word.
- **The Trial select scrolls**, since imported maps make the list longer than a screen. `rowWindow` (`state/menuPanel.ts`) keeps whole rows with the cursor's in view, so keys, gamepad and the touch stick need nothing new; the mouse wheel moves the cursor, stopping at the ends.

## Checking against Tiled
Tiled runs headless with `QT_QPA_PLATFORM=offscreen`: `tiled --export-map json in out` re-saves a map, and `tmxrasterizer map.tmj out.png` draws it.
