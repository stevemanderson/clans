# PRD: Art previewer

Status: completed. 2026-12-05
### Problem
The whelp and monsters are placeholder rectangles, and the real art will be drawn in an editor and exported as animated sheets. Today the only way to see a drawing is to play the game, reach the right stage or monster, and look at it at whatever zoom the camera has. There is nowhere to check that a sheet is the right size, anchored right and animates well before it goes in.

### Goal
A separate developer tool, started with `npm run art:preview`, shows any whelp stage, any monster and any exported animated sheet at a chosen whole-number zoom, with guides, so art can be checked before it is wired into the game.

### Users & Roles
- **Designer (Steve):** drops in an exported sheet and checks its size, feet, hitbox and animations, per clan colour.
- **Developer:** compares a sheet against the placeholder it will replace.

### Product Fit
This starts the art pipeline named open in `references/documents/stack.md`. It follows the pixel-art conventions recorded there (one pixel density; a bigger creature gets a bigger canvas, never a scaled one). It is a tool, not part of the game: it adds nothing to the shipped build.

The tool is a separate page, not a mode of the game at startup, so players never see it, the release build and its container are unchanged, and it can import the game's own drawing code to show exactly what the game draws.

### User Journeys Affected
None of the player's. A new developer journey.

```mermaid
flowchart LR
    A[Export sheet from the art editor into art/] --> B[npm run art:preview]
    B --> C[Pick a subject, clan and zoom]
    C --> D[Check guides, size and animations]
    D --> E{Looks right?}
    E -- no --> A
    E -- yes --> F[Wire the sheet in: a later PRD]
```

### Scope
In scope: the dev page and its npm script, the subject list, the controls and guides, Aseprite sheet loading and playback, and the size checks.
Out of scope: using a sheet in the game (a later PRD, with an art manifest), editing pixels, creating sheets, tilesets (see [Trials from Tiled](../trials-from-tiled.md)), and any change to the game's own drawings.

### Requirements
- **REQ-PREV-1:** `npm run art:preview` starts the dev server on a separate page, `preview.html`, and opens it. The page and its code are in no production build: `vite build` and `dist/` do not contain them, and the game does not link to it.
- **REQ-PREV-2:** The page lists its subjects: every whelp drawing (stage by sex, with the male drawing standing in where a female one is missing, as the game does), every enemy type, and every Aseprite export found under `art/` (a `.json` with its `.png`).
- **REQ-PREV-3:** A clan picker and a join-colour picker colour the whelp as the game does, from the same drawing code and colours the game uses (`WhelpPreview`), so what the page shows is what the game draws. A monster shows in its own colour.
- **REQ-PREV-4:** Zoom is a whole number from 1 to 8, with crisp pixels (no smoothing). The subject sits on a flat background that can be switched among dark, light and the game's grass colour.
- **REQ-PREV-5:** Guides can each be switched on and off: a pixel grid, the 16 px tile outline, the canvas outline (the whelp's stages are 32, 48 and 64 px square), the hitbox (`WHELP_SIZE`, `CREATURE_SIZE`) and the anchor point (bottom centre). The guides are drawn for a whelp or monster at its true size relative to the tile.
- **REQ-PREV-6:** A "stages" view shows the whelp's three stages side by side at the same zoom and on one ground line, to judge growth.
- **REQ-PREV-7:** For a sheet, the page lists its tags (`idle`, `walk`, `attack`, `hurt`, `die`, or whatever the file names) and plays the chosen one with per-frame durations from the file. It loops, pauses, steps one frame at a time, and shows the frame number.
- **REQ-PREV-8:** The page checks each sheet and lists warnings, not errors. Each frame's width and height should be a multiple of 8. Frames should be the same size throughout. The tags `idle` and `walk` should exist. Every tag's frames should be in range. It also lists the sheet's frame size and number of frames. The checks are pure functions with no Phaser import.
- **REQ-PREV-9:** The first Aseprite file shipped under `art/` is a small example sheet, so the tool can be tried straight away, and it is used by the tests.

### Edge Cases & Constraints
- No `art/` folder, or one with no sheets: the page still lists the placeholder drawings.
- A `.json` with no matching `.png`, or a file that is not an Aseprite export: listed with a clear error, and the rest of the page works.
- The sheet may be a hash- or array-style Aseprite export. Both load.
- A frame wider than the page's area scales the viewport, never the sprite by a fraction.
- The tool needs a network only to install packages, as the game does.
- It runs on a laptop with no GPU: no heavy work per frame.

### Acceptance Criteria Per Requirement
- REQ-PREV-1: `npm run build` produces no `preview` output in `dist/`, and `Dockerfile.web` is unchanged. The script opens the page.
- REQ-PREV-2: a test of the subject list function returns the three male stages, the female fallbacks, each enemy id, and the example sheet.
- REQ-PREV-3: the whelp on the page matches the lobby's `WhelpPreview` for the same clan, colour and stage.
- REQ-PREV-4: zoom accepts 1 to 8 only. A manual check shows no blur at any zoom.
- REQ-PREV-5: each guide can be switched off and on, and the hitbox guide's size equals `WHELP_SIZE`.
- REQ-PREV-6: the three stages appear at one zoom, bottoms aligned.
- REQ-PREV-7: the example sheet's tags play at their file durations, pause, and step.
- REQ-PREV-8: pure checks pass and fail on built-in good and bad sheets (a 12 by 12 frame, mixed frame sizes, a missing `walk`).
- REQ-PREV-9: the example sheet loads in the tool and in the tests.

### Open Questions
- The example sheet is a made-up little sprite drawn by a script. Is that enough until the designer exports a real one?
- Should the tool later also show tile sheets? That waits for the tileset.

### Where to start
- `package.json` scripts: `controls:doc` and `saved-data:doc` are the pattern for a script. Add `art:preview` as `vite --open /preview.html`. There is no `vite.config`, so add one only if the multi-page setup needs it, and keep `preview.html` out of the build input. Check `npm run build` leaves it out.
- `src/entities/WhelpPreview.ts` and `src/config/whelp-art.ts`: the drawing code to reuse (`DRAWINGS`, `WHELP_DRAWINGS`, `STAGE_DRAW_SIZE_PX`).
- `src/entities/Creature.ts:123` (`creatureTextureKey`), `src/config/enemy-types.ts` (the types) and `src/config/map.ts:3` (`TILE_SIZE`) for the guides.
- Phaser 3.80 loads Aseprite exports with `load.aseprite(key, png, json)` and `anims.createFromAseprite(key)`, which gives the tags as animations. The page can be a small Phaser game of its own, or plain canvas and DOM. Choose whichever is shorter.
- New pure code goes in `src/state/art-check.ts`, with `tests/art-check.test.ts` (any `tests/*.test.ts` runs, with nothing to register).
- Add a short "Art previewer" section to `references/documents/stack.md` (commands) and a line in `references/documents/INDEX.md` if a new reference doc is made.
