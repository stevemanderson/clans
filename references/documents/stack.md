# Stack

Browser-first POC. Top-down, pixel-art RPG with same-screen multiplayer.

## Runtime and tooling

- **Game engine:** Phaser 3 (`phaser` 3.80.1), 2D, WebGL with Canvas fallback.
- **Language:** TypeScript 5.4.5, `strict` mode.
- **Build and dev server:** Vite 5.4.11.
- **Node:** 20 or later (developed on 24).

Versions are pinned exactly in `package.json`. Bump them deliberately, not by accident.

## Commands

- `npm install`: install dependencies.
- `npm run dev`: dev server with hot reload.
- `npm run typecheck`: `tsc --noEmit`.
- `npm run build`: typecheck, then production build into `dist/`.
- `npm run preview`: serve the production build.
- `npm run trials:import`: turn `maps/*.tmj` into `src/config/trials-imported.ts`; `npm run trials:tileset` remakes the placeholder tileset image ([Making a Trial in Tiled](trials-in-tiled.md)).
- `npm test`: `scripts/run-tests.mjs` bundles every `tests/*.test.ts` with esbuild (it comes from Vite) and runs each under Node (pure state only, no Phaser). A new suite is a new file in `tests/`, with nothing to register. It prints only failures and one summary line, and exits 1 on any failure. `npm test -- skill minion` runs only the suites whose file name contains a word, and `npm test -- --verbose` prints every suite's full output.

## Whelp art

The whelp is drawn from the designer's sheets, not from code (Whelp art 01). Sources are `art/whelp/<stage>-walk-<dir>.aseprite` (stage `welp`, `fledgling` or `integrum`; dir `down`, `up`, `left` or `right`; 4 or more frames, and the walk plays them all); their exports are `public/art/whelp/<stage>-walk-<dir>.png` and `.json` (Aseprite JSON, array form, tag `walk_<dir>`), served at `art/whelp/`. The canvases are 32, 48 and 64 px square (`STAGE_DRAW_SIZE_PX`, `src/config/whelp-art.ts`). `src/art/loadWhelpSheets.ts` loads and checks them all before the first scene (`src/main.ts`), and a missing or wrong one stops the game with the file named; the frames then live in `src/state/whelp-sheets.ts`. Replacing a sheet means overwriting its two files. A drawing with `mirrorRight` (`DRAWINGS`; the Welp) has no right sheet: its right walk is its left one flipped. Its gear still has its own right sheet, with the tag `walk_right`.

Gear worn by a whelp is drawn per stage on the whelp's own canvas (Inventory preview). A drawing is listed in `GEAR_DRAWINGS` with the stages it has, and an item names it in its `overlay` (`src/config/items.ts`). Its exports are `public/art/gear/<drawing>-<stage>-walk-<dir>.png` and `.json`, with the same frame size, frame count and tags as the whelp's sheet; `src/art/loadGearSheets.ts` checks that before the first scene. `example-cap` is a stand-in made by `scripts/make-gear-sheets.mjs`. An item with no drawing shows as a placeholder shape on the inventory page, and not at all on the whelp in the world.

The designer's colours are roles, swapped by `recolour` (`src/state/whelp-recolour.ts`): cyan `#00f8fb` is the player's join colour; yellow `#d5c95e` is the clan colour, with `#ada343`, `#b6ac4c` and `#918940` its darker shades; brown `#543e25` is the clan's marking colour, with `#3c281b` darker; black, the grey eyes `#444444` and the half-transparent shadow stay. Draw a new sheet with these colours and it takes the clan's and the player's. The sprite is centred on the whelp's position, so the 12 px hitbox (unchanged) is at the centre of the drawing. The whelp faces the way it last moved (`facingFor`, the larger axis of where it really went) and shows frame `walkFrame(distance walked)` of that direction's walk, a new frame every `WALK_FRAME_PX` (`src/config/whelp.ts`), with frame 0 as the idle pose whenever it is not moving (`Whelp.stand()`). Both rules are in `src/state/whelpWalk.ts`. See [Whelp art 02](../../docs/prds/completed/whelp-art-02-walking.md).

## Monster art

A monster with real art names it in the enemy type table (`art: { sheet, size, walkFramePx }`, `src/config/enemy-types.ts`; Drupal art). The source is `art/monsters/<sheet>.aseprite` and the export `public/art/monsters/<sheet>.png` and `.json` (Aseprite JSON, array form, four square frames in a row, the layers flattened and the shadow kept). `src/art/loadMonsterSheets.ts` loads and checks every named sheet before the first scene, beside the whelp's (`src/main.ts`); a missing or wrong one stops the game with the file named. A drawing faces left and is flipped to face right. A creature with art is centred on its position, so its hitbox is at the centre of the drawing (`hitboxPx` on the type, default 12 px; the Drupal's is 24 px, and every range is unchanged), walks by distance (`walkFramePx` per frame, the whelp's `walkFrame`), and is not recoloured; its health bar sits above the art. Its body and raised minion use frame 0, and the Bestiary portrait is the art fitted to the cell (`portraitFor`). A type with no `art` is the placeholder, as before. To add a monster's art: draw the sheet, export it, add `art` to its type.

## Map props

A prop is a drawing larger than a tile that blocks only some tiles (Map props): the dead tree and the stump. Each is a row of `PROPS` (`src/config/props.ts`): its size, the tiles it blocks and where those sit in the drawing. A map lists them in `props`, by the top left blocked tile, and `mapSolids` (`src/state/props.ts`) adds those tiles to the obstacles for every rule and check. The source is `art/props/<id>.aseprite`, the export `public/art/props/<id>.png` (and `<id>-shadow.png`, drawn on the ground at half opacity), and `maps/prop-<id>.png` is the flattened picture Tiled shows (`maps/props.tsx`).

Whelps, creatures, minions and props are drawn in order of their ground line, the bottom of the hitbox or of the blocked tiles (`standingDepth`, `src/state/draw-order.ts`). Anything new that stands on the map takes its depth from there; health bars use `BAR_DEPTH`. One-tile obstacles stay under everyone.

## Ground tiles

A map may paint its ground from the field tileset (Ground tiles): `ground` on a `MapDef` is one number per tile, row by row, 0 for none or a tile of the set counted from 1 (`src/config/ground.ts`). It is for looks only. The source is `art/ground/field.aseprite`, the export `public/art/ground/field.png`, with the same picture at `maps/field.png` for Tiled. `drawGround` (`src/entities/Ground.ts`) bakes it into one texture at depth 1, over the flat ground and its grid lines, so anything on the map needs a depth above 1.

## Art previewer

`npm run art:preview` starts the dev server and opens `preview.html`, a developer page (not in `vite build` or `dist/`, and nothing the game loads imports it) that shows any whelp stage, any monster and any Aseprite export in `art/` at zoom 1 to 8, with a pixel grid, the 16 px tile, the hitbox and the anchor. The page is `src/preview/main.ts`, plain canvas and DOM. It draws the whelp through `whelpRects` in `src/entities/WhelpPreview.ts` (the lobby's own drawing) and a monster through `portraitFor`. The pure parts are `src/state/art-sheet.ts` (reading a hash- or array-style export and playing a tag), `src/state/art-check.ts` (the warnings: frame sides a multiple of 8, one frame size, `idle` and `walk` tags, tags in range) and `src/state/art-subjects.ts` (the subject list and the zoom). To add a sheet, drop the export's `.json` and `.png` under `art/` and reload. `art/example-sprite.*` is drawn by `node scripts/make-example-sheet.mjs`.

## Release to the cluster

The game runs at `clans.arbres.home` (home network only) from the `clans` namespace. The arbres repo defines it in `jsonnet/applications/clans/` and `argo-apps/clans/`.

- `Dockerfile.web` builds in two stages: `npm ci`, `npm test` and `npm run build` on node 22, then `dist/` is served by `nginx-unprivileged` on port 8080 with `nginx.web.conf` (CSP, cache headers). `references/` stays in the build context because `tests/controls.test.ts` reads `references/documents/controls.md`.
- `scripts/release.sh <X.Y.Z> "<name>"`, run on a clean `main`, bumps `package.json` and the lockfile, commits, then builds and pushes `registry.arbres.home/clans/web:<X.Y.Z>` and `registry.arbres.home/clans/relay:<X.Y.Z>` (from `Dockerfile.relay`, Network play 01b). Both are tagged with the game's version. It doesn't push git or touch arbres.
- Then push `main`, set `local version` in arbres' `jsonnet/applications/clans/app.jsonnet`, run `task build-app name=clans`, commit and sync.

## Layout

- `index.html`: host page with a `#game` container.
- `src/main.ts`: Phaser game config (pixel art on, resize-to-parent scaling) and scene list.
- `src/scenes/`: one file per Phaser scene.
- `src/config/`: shared constants with no Phaser import, such as the Academy map size (`map.ts`), the whelp's spawn and stats (`whelp.ts`) and the obstacle layout (`training-ground.ts`).
- `src/state/`: game state with no Phaser import, such as the whelp's stats (`whelpStats.ts`).
- `src/entities/`: Phaser objects that show game state, such as the whelp (`Whelp.ts`) and the obstacles (`Obstacles.ts`).
- `src/relay/`: the relay's rules with no I/O (`core.ts`), the rules-only part of Network play 01: sessions by ID, seats and message routing.
- `server/`: the relay as a WebSocket service (`index.ts`, with its constants in `wire.ts`), Network play 01b. `npm run relay:build` bundles it with the core and `ws` into `server/.build/relay.mjs`, and `Dockerfile.relay` ships that file. Config is `PORT`, `ALLOWED_ORIGINS`, `MAX_CONNECTIONS` and `TICK_MS`; the wire is in `network-messages.md`.
- `src/net/`: the relay client (Network play 02a). `client.ts` is a pure state machine over an injected socket and timers, `browser.ts` is the WebSocket adapter and worker timers (`heartbeat.worker.ts`, so a hidden tab still heartbeats), `browser-url.ts` picks the relay's address (`wss://<page host>/relay`, or `ws://localhost:8092/` on localhost) and `active.ts` holds the one client a session uses. The scenes `ModeScene`, `HostScene` and `JoinScene` come before the start screen; `state/idEntry.ts` and `state/netMenus.ts` are their pure steps. `state/remoteSeat.ts` holds the remote seats' pure rules (Network play 02b): a joiner's guest steps, the host's validation and table, and the lobby sent to joiners. `state/netInput.ts` holds the controls frame, its validation and the store of remote seats' controls (Network play 03), and `net/hostControls.ts` and `net/remoteInputs.ts` bind them to the session. `state/snapshot.ts` holds the host's snapshot of the world, its builder, its size guard and the joiner's checker (Network play 04a), and `net/snapshots.ts` the latest one a joiner has kept (with the one before it and the unplayed events, Network play 04b). `net/controlsPump.ts` sends a joiner's controls. `scenes/RemoteScene.ts` draws the host's world from `state/drawPlan.ts` (names checked against `state/worldNames.ts`, smoothing in `state/blend.ts`), reusing the Academy's entities and `entities/MapBase.ts`.
- `tests/`: checks for the pure state rules, run by `npm test`.

## Decisions to keep

- Pixel art is on (`pixelArt: true`), so sprites are never blurred.
- Scaling uses `RESIZE` with centring, so the canvas fills the viewport and works on phones.
- Camera zoom: a lone player is zoomed in to `CAMERA_PLAYER_ZOOM` (2, a whole number so pixels stay crisp). Several players zoom out just far enough to keep all living whelps on screen, down to `CAMERA_MIN_ZOOM` (`src/config/camera.ts`, `src/state/camera.ts`). Zoomed-out steps are fractional and may soften.
- Screen-fixed UI (the HUD strips) uses its own camera at zoom 1, not a scroll-factor-0 container, because a container still zooms with the map camera. The map camera covers only the area above the strip. Map-space objects must be added to the HUD camera's ignore list (`src/scenes/AcademyScene.ts`). Each joined whelp has one strip in an equal slot of the band (`src/state/hud.ts`, `hudSlots`).
- Movement collision is a `Blocked` predicate passed into the pure movement rules, so the rules stay testable without Phaser. Movement goes one axis at a time in 1 px pieces, so the whelp slides along an obstacle (`src/state/movement.ts`).
- Progress that must outlive a scene (a whelp's stats, inventory and gold) lives in a party record outside any scene (`src/state/party.ts`), passed into the scene as init data. An entity like `Whelp` takes that state in and only shows and moves it; it does not create its own.
- Aim and attack input: the mouse, the right stick and a drag on the touch ATTACK button are read only in `src/input/InputActions.ts`, which returns directions (the mouse as its current world point while it is a manual aim) and never a stick position. The aim rules are pure (`src/state/aim.ts`) and the same for every device: `stepAutoAim` takes a manual aim, else the nearest creature in reach, else the move, and `stepMouseHold` times the mouse.
- Touch: the on-screen controls are a DOM overlay (`src/input/TouchControls.ts`) drawn from the layout data in `src/config/touch.ts`; `InputActions` reads it as the `touch` device, and only where `?touch=1` or a coarse primary pointer is detected. The stick maths shared with pads is `src/state/stick.ts`. A HIDE / SHOW button (not in the layout) hides the sticks and buttons; the state is saved under `clans.touchHidden` through `src/state/flag.ts`.
- Pixel art uses one pixel density for the whole game. A bigger creature gets a bigger canvas, never a scaled one: a pixel on screen is the same size on a Welp and on a boss, and only the whole-number camera zoom scales anything. The tile is 16 px. The whelp's stages are drawn on their own canvases (Welp 32 by 32, Fledgling 48 by 48, Integrum 64 by 64, to be confirmed with the real art), so a whelp is two, three and four tiles wide. Monster and boss canvases are not decided yet; they follow the same rules. The code still draws the placeholders at 12, 16 and 20 px (`STAGE_DRAW_SIZE_PX`) until the real art lands. Sizes are multiples of 8, art is centred on its entity's position, so the hitbox is at the centre of the drawing, and the hitbox stays separate from it. See [Art previewer](../../docs/prds/completed/art-previewer.md).
- The game does not depend on its renderer for logic. Keep the input layer separate from game state so a later port (for example, Switch) only replaces the shell.
- Mobile packaging, if needed, will wrap the browser build (Capacitor). It is not part of the POC.

## Open

- Save format and persistence: not decided.
- Asset pipeline: art is drawn in Aseprite (or a compatible editor) and exported as sheets with tagged animations. Trial maps can be laid out in Tiled and imported ([Making a Trial in Tiled](trials-in-tiled.md)).
