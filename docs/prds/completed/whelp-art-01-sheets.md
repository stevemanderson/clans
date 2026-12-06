# PRD: Whelp art 01: Real sheets, recoloured and sized

Status: completed. 2026-12-05
### Problem
The whelp is a stack of coloured rectangles drawn in code (`config/whelp-art.ts`). The designer has now drawn the real whelp: a 4-frame walk in four directions at three stage sizes. Nothing in the game loads it, and the drawing is fixed yellow with a cyan outline, while the game colours every whelp by its clan (body, markings) and its player (outline).

### Goal
The whelp is drawn from the designer's sheets at each stage's real canvas (Welp 32 px, Fledgling 48 px, Integrum 64 px), recoloured to its clan and join colour, standing on its hitbox as the rectangles did. This slice shows one still frame, the walk-down pose; [Whelp art 02](whelp-art-02-walking.md) makes it face and walk.

### Users & Roles
- **Player:** sees the real whelp in the game, in their clan's colours and their own outline colour.
- **Designer (Steve):** replaces a sheet and sees it in the game with no code change.

### Product Fit
This is the first real art in the game and starts the art pipeline named open in `references/documents/stack.md`. It follows that file's pixel rules: one pixel density, a bigger stage gets a bigger canvas and is never scaled, art is anchored at the bottom centre, and the hitbox stays separate from the drawing (`WHELP_SIZE`, 12 px). The sheets are exported from the designer's Aseprite files; the [Art previewer](art-previewer.md) can check them but is not required.

### User Journeys Affected
None change. Every screen that shows a whelp now shows the real one (play, lobby seat, start screen).

### Scope
In scope: the sheet files and where they live, loading them at startup, the recolour rule, the three stage sizes, the anchor, effects on the new sprite, and the whelp previews.
Out of scope: facing and walking (slice 02), monsters (the [Drupal](drupal-art.md)), a female drawing (the male sheets stand in, as today), attack and hurt animations, and any change to movement, collision or hit rules.

### Requirements
- **REQ-WA-1:** The designer's sources are committed under `art/whelp/` as `<stage>-walk-<dir>.aseprite`, with stage `welp`, `fledgling` or `integrum` and dir `down`, `up`, `left` or `right` (12 files, 4 frames each at 100 ms). Their exported sheets (an Aseprite JSON export in array form, with a `.png` beside it, tag `walk_<dir>`) are served from `public/art/whelp/` under the same names. The three Down files and the rest are those delivered as `L_Base_Walk_Down`, `L_Fledgling_Walk_Down` and so on; `Base` is the Welp.
- **REQ-WA-2:** The sheets load once, before the first scene that makes a whelp. A sheet that is missing, or whose frame size is not its stage's canvas (32, 48, 64), or that has fewer than 4 frames, stops the game at startup with a message naming the file and what is wrong, as `validateArt` does for the tables today. All four directions are checked now so slice 02 cannot ship a bad sheet.
- **REQ-WA-3:** `STAGE_DRAW_SIZE_PX` becomes `welp: 32, fledgling: 48, integrum: 64`. The generated drawings (`DRAWINGS`, `partRects` and the `WHELP_DRAWINGS` table) are removed, along with the tests that only checked them. The lookup for a sex and stage keeps the male fallback: a sex with no sheet for a stage uses the male one.
- **REQ-WA-4:** A pure recolour function (no Phaser import) takes a frame's pixels and a set of colours (clan body, clan marking, join colour) and returns new pixels. The source colours map by role: the cyan outline (`#00f8fb`) becomes the join colour; the three yellows (`#d5c95e` brightest, `#ada343` middle, `#918940` darkest) become the clan body colour and two darker shades of it; the two browns (`#543e25`, `#3c281b`) become the clan marking colour and a darker shade of it. Black, the grey eyes (`#444444`) and the semi-transparent shadow are left alone, and a pixel with an unknown colour is left alone.
- **REQ-WA-5:** Each darker shade is computed by one pure function from the clan colour (each channel keeps a fixed share of its value, 81% and 68% for the two yellows and 71% for the dark brown, the ratios the designer drew), so it is always in range. The brightest yellow is exactly the clan colour, so the clans' colours stay as distinct on the sprite as they are in the table (`tests/clans.test.ts` unchanged).
- **REQ-WA-6:** The recoloured texture is made the first time a stage, direction, clan colour and join colour are asked for, and cached under a key built from them. Slice 01 asks only for direction `down`, frame 0. A stage change swaps the texture in play, as `syncLook` does now.
- **REQ-WA-7:** The sprite is centred on the whelp's position, so the hitbox is at the centre of the drawing (the first build stood the art on the hitbox's bottom; the designer asked for the centre, as for the Drupal). `WHELP_SIZE`, movement, collision and every hit and reach rule are unchanged. Positions stay whole pixels so the art is crisp.
- **REQ-WA-8:** The status-effect glow and the heal flash still show. The glow is a square of the effect colour behind the whelp, sized to the hitbox plus `GLOW_PX` and centred on it (not the canvas, which would cover several tiles). A downed whelp is hidden as now.
- **REQ-WA-9:** Every place that shows a whelp (the lobby seat, the start screen, the previews in `WhelpPreview`) shows the same real art: the down pose, frame 0, in the seat's colours at its stage, drawn as rectangles and fitted to its box with no smoothing (each target pixel takes the commonest colour of the art pixels it covers, so the thin outline survives a shrink). A bigger stage fills more of the box, as before. A seat with no clan chosen yet keeps the empty frame.
- **REQ-WA-10:** `references/documents/stack.md` records the confirmed canvases (32, 48, 64), where sheets live (`art/` sources, `public/art/` exports) and the recolour roles, so the next artist knows which colours are the clan's and which are the player's.

### Edge Cases & Constraints
- A clan colour so dark that its shades are nearly the same: the sprite still draws, with fewer visible tones. Tests cover black and white.
- A join colour equal to the clan colour: the outline and body match, as today.
- The whelp is now one to four tiles wide and 32 to 64 px tall, while monsters are still 12 px. Expect it to look large next to them until their art lands, and to draw over walls and the tiles above it. This is accepted for this slice; depth ordering by y is a later PRD if it looks wrong.
- Camera zoom steps that are not whole numbers (several players) may soften the art. This is already recorded in `stack.md`.
- No GPU or heavy work per frame: a texture is made once per colour set, never per frame.
- The Welp's side and back sheets and the Fledgling's and Integrum's sheets of every direction are stand-ins drawn to match the designer's down walk (see Open Questions). They are valid sheets and are replaced by overwriting the file.

### Acceptance Criteria Per Requirement
- REQ-WA-1: the 12 `.aseprite` files and 12 sheets exist under the named paths; a test reads each JSON and checks frame size and 4 frames.
- REQ-WA-2: a test of the validation function passes on the shipped sheets and fails, naming the file, on a missing sheet, a 31 px frame and a 3-frame sheet.
- REQ-WA-3: the `validateArt` test passes with the new sizes; no `DRAWINGS` import remains; a female whelp at any stage gets a sheet.
- REQ-WA-4: the recolour test: a pixel of each source colour maps to its role's colour; black, grey and the shadow are unchanged; alpha is kept.
- REQ-WA-5: the shade test: each shade is the stated share of the colour, stays in range for `0x000000` and `0xffffff`, and every clan's colour is the sprite's brightest body tone.
- REQ-WA-6: asking twice for the same colour set returns one texture; two join colours give two.
- REQ-WA-7: manual check: the hitbox is at the centre of the drawing and the whelp collides exactly where it did.
- REQ-WA-8: manual check with each effect: the glow shows behind the sprite and the flash shows.
- REQ-WA-9: manual check of the lobby seat and start screen at each stage's level, against the in-game whelp.
- REQ-WA-10: the stack note exists and is listed in `references/documents/INDEX.md` if it becomes its own file.

### Open Questions
- Only the Welp's walk-down is the designer's own drawing. Its up, left and right sheets, and all four directions of Fledgling and Integrum, are generated stand-ins in the same palette (the Fledgling and Integrum stand-ins are drawn at 48 and 64 px, not scaled). Does the designer want to redraw them before this is built, or after?
- Who exports the sheets from Aseprite? The 12 exports in `public/art/whelp/` were written by a script (not Aseprite) in the Aseprite JSON array format, and the Fledgling and Integrum sources are generated. Re-export them from Aseprite when the art is touched up; the game reads them the same.
- The [Art previewer](art-previewer.md) lists exports found under `art/`, and its checks expect `idle` and `walk` tags, while these sheets are tagged `walk_<dir>` and the game serves them from `public/art/`. Should the previewer also list `public/art/` and accept `walk_*` tags, or should the exports live in `art/` and be copied to `public/art/` at build? Not done in this slice: the previewer draws the whelp from the game's sheets (it loads `public/art/whelp` first), but still lists only `art/` for its own sheet subjects.
- The female whelp uses the male sheets. Fine until a female sheet exists?

### Where to start
- `src/entities/Whelp.ts:149` (`ensureSpriteTexture`) builds the placeholder texture from `DRAWINGS` with `fillRect`; replace it with a texture made from the recoloured sheet frame. `Whelp.ts:77` and `:84` make the sprite (add `setOrigin(0.5, 1)` and the feet offset); `:93` `showEffect` and `:106` `syncLook` are the glow and stage swap.
- `src/config/whelp-art.ts` and `src/state/whelpArt.ts`: remove the drawings, keep `drawingFor`'s male fallback idea as a sheet lookup, change `STAGE_DRAW_SIZE_PX`, and extend `validateArt` (it already runs at startup).
- `src/entities/WhelpPreview.ts:22` `drawWhelpPreview` draws into a `Graphics` with `fillRect`; find its callers (`grep -rn drawWhelpPreview src`) and change them to show an image.
- New pure code in `src/state/` (a recolour and shade file), with `tests/whelp-recolour.test.ts` (any `tests/*.test.ts` runs with nothing to register). Pattern: `src/state/whelpArt.ts` and `tests/stage.test.ts`.
- Phaser 3.80 can load a sheet with `this.load.aseprite(key, png, json)`; read pixels with a canvas texture (`textures.createCanvas`) to recolour, or `getPixel`. Scenes have no boot scene today: `StartScene` is first, so preload there, once.
- Colours: `src/config/clans.ts` (`color`, `marking`) and `Whelp.ts:18` (the `WhelpColors` type).
