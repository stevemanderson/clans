# Art previewer — 2026-12-05
**What was built:** A developer page, `preview.html`, started with `npm run art:preview` (`vite --open /preview.html`). It shows any whelp stage (by sex, the male drawing standing in for a missing female one), a three-stage view on one ground line, any enemy type, and any Aseprite export found under `art/`, at zoom 1 to 8 with a pixel grid, the 16 px tile, the hitbox and the bottom-centre anchor. A sheet's tags play with the file's own durations, with loop, pause, step and the frame number, and the page lists warnings about the sheet. `art/example-sprite.json` and `.png` is a made-up 16 by 16, 8-frame sprite (idle, walk, attack), drawn by `scripts/make-example-sheet.mjs`.

**Key decisions:**
- The page is plain canvas and DOM, not a Phaser game, and it reuses the game's drawing through its pure parts. Nothing the game loads imports `src/preview/`, and Vite builds only `index.html`, so `dist/` holds no preview output and `Dockerfile.web` and the release are unchanged. No `vite.config` was needed.
- `whelpRects` was split out of `drawWhelpPreview` (`src/entities/WhelpPreview.ts`): the outlines in the join colour first, then the parts in the clan's colours. The lobby and the page both draw from it, and a test records the lobby's calls against it. A monster is drawn from `portraitFor` at scale 1 in a cell with a 2 px margin, which fills the hitbox exactly.
- Sheets are found with `import.meta.glob` over `/art/**`, and a sheet's PNG is the `.json`'s name with `.png`. With no `art/` folder the placeholders still list. A sheet that does not parse, or has no PNG, is listed with its error.
- The checks only warn (frame sides a multiple of 8 for every frame, one frame size, `idle` and `walk` tags, tags in range), so a sheet that breaks a rule can still be looked at.
- Playback is a frame timer, not a clock: each frame shows for its own duration, so the real step can run a tick (about 15 ms) long. A tag that does not loop stops on its last frame and the page reads as paused.
- The hitbox and the anchor are both drawn bottom-centre on the ground line. The game centres a whelp on its position, so the guides show the art's feet, not the game's centre.
- The theme test bans the palette's raw colours outside `config/theme.ts`, so the dark background is `PALETTE.backdrop`.

**Patterns introduced:**
- `src/state/art-sheet.ts` (`parseSheet`, `tagSequence`): hash- and array-style exports into plain frames and tags, with an error value, not a throw, for a bad file.
- `src/state/art-check.ts` (`checkSheet`, `sheetInfo`) and `src/state/art-subjects.ts` (`listSubjects`, `isZoom`): pure, with no Phaser import.
- A page script that needs a Vite feature (`import.meta.glob`) keeps it in `src/preview/main.ts` and passes plain data to pure functions, so tests run under Node.

**Files changed:** `preview.html`, `src/preview/main.ts`, `src/state/art-sheet.ts`, `src/state/art-check.ts`, `src/state/art-subjects.ts`, `src/entities/WhelpPreview.ts`, `art/example-sprite.*`, `scripts/make-example-sheet.mjs`, `package.json`, `tests/art-check.test.ts`, `references/documents/stack.md`.

**Links:** PRD `docs/prds/completed/art-previewer.md`; the pixel-art conventions in `references/documents/stack.md`; the next step is wiring a sheet into the game (a later PRD, with an art manifest).
