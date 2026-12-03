# PRD: UI theme 01: Pixel font, shared theme and panels

Status: completed. 2026-12-03
### Problem
Every menu and screen draws its text in the browser's default `monospace`, which looks different on every machine and is not pixel art. Each of `PauseMenu`, `ResultsScreen`, `Hud` and the pages repeats its own copy of the same colours and font. Panels are flat rectangles with a one-pixel edge. The game looks unfinished at the first screen a player sees, and a change to the look means editing a dozen files.

### Goal
Every menu and screen uses one bundled pixel font and one shared theme, and panels look like panels (bevelled, shadowed, padded), with no change to what any screen says or does.

### Users & Roles
- **Every player**, on every device. The font must read at phone sizes as well as desktop.

### Product Fit
[Visual and HUD references](../../../references/documents/visual-references.md) say pixel art stays crisp and the HUD is fixed to the screen. A pixel font and a shared palette follow both. This is slice 1 of 2. [UI theme 02](../ui-theme-02-rows-and-screens.md) builds the row highlights, columns and the start and lobby screens on this slice's theme module.

### User Journeys Affected
None change. Every screen looks different and works as before.

### Scope
**In scope**
- One open-licence (OFL or similar) fixed-width pixel font file, bundled in the repo with its licence text, and loaded before the first scene starts, so no screen ever draws in a fallback font.
- `src/config/theme.ts`: the palette (panel, panel edge, backdrop, track, text, muted text, accent, good, bad), `FONT_FAMILY`, the font's character width as a fraction of its size (`CHAR_WIDTH_EM`) and the spacing steps.
- `panelRects` in the theme (pure, so it is tested) and `drawPanel(g, x, y, w, h)` in `src/entities/drawPanel.ts`, which draws it: the panel with a bevel (a light one-pixel line on the top and left inside edge, a dark one on the bottom and right), a drop shadow under it and the existing edge.
- Every file that defines its own font or palette constants imports them from the theme instead. Colours keep their current values, so the only visible change is the font and the panel.
- The pause menu, results screen, Hud strip, the trial select and the start and lobby text use the font. The dialog panels (pause menu, results screen, Trial select, shop, chest and goal panel) use `drawPanel`.
- The touch buttons in `index.html` use the same font for their labels.
- The start screen, the lobby and the pause menu (the menu the Start button opens) draw in a panel whose size depends only on the viewport. In the start screen and lobby a list too long for it scrolls inside, and in the pause menu a text page too big for it scrolls (a page that is not text is scaled down to fit) (moved here from [UI theme 02](../ui-theme-02-rows-and-screens.md) after a play test: the menu jumped in size from tab to tab and left the viewport).

**Out of scope**
- Row highlights, label and value columns, colour hierarchy and the start and lobby panels (all [UI theme 02](../ui-theme-02-rows-and-screens.md)).
- Menu transitions and animation.
- Real art: icons, portraits, a logo.
- Changing any text, any layout rule or any input.

### Requirements
- **REQ-1 Font bundled and loaded.** A fixed-width pixel font ships in the repo with its licence file, and the game waits for it to load before the first scene. A failed load falls back to `monospace` and the game still starts.
- **REQ-2 One theme.** `src/config/theme.ts` holds the palette, `FONT_FAMILY`, `CHAR_WIDTH_EM` and the spacing steps. No other file defines a font family string or a panel, edge or text colour.
- **REQ-3 Same colours.** Every colour the theme takes over keeps its current value, so only the font and the panel treatment differ from today.
- **REQ-4 Panels.** `drawPanel` draws the bevel, the shadow and the edge. The pause menu, results screen, Trial select, shop, chest and goal panels use it. The Hud strip is not a dialog: it takes the theme's colours and keeps its own shape. A panel's inner content does not move by more than the bevel width.
- **REQ-5 Every Phaser text uses the font.** All text objects in the scenes and entities take `FONT_FAMILY` from the theme, and the touch labels in `index.html` use the same font.
- **REQ-6 Alignment survives.** Pages that pad columns with `padEnd` still line up, and the lobby's and start screen's fit estimate uses `CHAR_WIDTH_EM` in place of the fixed `0.6`, so text still fits the screen at every size they used to.
- **REQ-7 Crisp.** Text is drawn at whole-pixel sizes at or above the font's native grid, so it never blurs. The menus keep their current minimum sizes unless the font needs larger ones, in which case the theme sets the floor.
- **REQ-8 Steady panels.** The pause menu has one panel size for every tab, from the viewport alone (`menuPanel` with `PAUSE_SHAPE`). Changing tab, spending a point, or any change in a page never changes the panel's size or position, and the panel never extends past the viewport. A page of text (Stats, Bestiary, Controls) taller than the panel keeps its text size and scrolls inside it: the text is clipped to the panel, a thin bar shows where the view sits, the mouse wheel scrolls, up and down scroll a page with no cursor, and a page with a cursor row keeps that row in view. A page that is not text (the Inventory grid) that does not fit is scaled down, a pixel at a time, to a floor of 8 px. The start screen and lobby draw in a panel whose size, and whose text size, come from the viewport alone (`menuPanel`). Moving the cursor, picking a saved game, the delete prompt, a message or a seat joining never changes either, and the panel never extends past the viewport. A list longer than the panel scrolls inside it with the cursor row always in view and a line each for the rows above and below, and the lobby cuts its lines after the seats from the end, with a line saying how many are below. The text is never shrunk to fit.
- **REQ-9 Docs.** `references/documents/visual-references.md` names the theme module and the font with its licence, and its index line is current.

### Edge Cases & Constraints
- **Font fails to load or is blocked:** fall back to `monospace` and continue. Alignment and fit may be rougher, but nothing throws.
- **Small phone:** the tab row and the lobby text still fit. The font's glyphs are wider or narrower than `monospace` was, so the existing shrink-to-fit loops run against `CHAR_WIDTH_EM`.
- **Resize and rotate:** panels redraw as they do now. `drawPanel` is called from the existing redraw, never cached by size.
- **Offline play:** the font is served from the game's own origin and needs nothing from a third party.
- **Licence:** only a font whose licence allows bundling and redistribution in a game is added, and its licence text ships beside it.

### Acceptance Criteria Per Requirement
- **REQ-1:** A manual check that the first frame of the start screen is already in the pixel font, and with the font file blocked in the browser the game starts in `monospace`. The licence file is in the repo.
- **REQ-2:** A test that scans `src/` and `index.html` for `fontFamily: "` and `FONT_FAMILY =` outside the theme and for the old hex panel and text literals, and finds none.
- **REQ-3:** A test that the theme's palette values equal the values the files used before, listed in the test.
- **REQ-4:** A pure test of the bevel, shadow and edge rectangles `drawPanel` computes for a given size (the rectangle maths split out from the drawing). A manual check of the panels.
- **REQ-5:** The scan in REQ-2 also finds no `monospace` string outside the theme and its fallback.
- **REQ-6:** Manual: the Stats, Inventory and Shop pages' columns line up, and the lobby and start screen fit at 320, 640 and 1280 pixels wide. A pure test of the fit estimate with `CHAR_WIDTH_EM`.
- **REQ-7:** Manual: no blur at 1x and at a high-DPI scale.
- **REQ-8:** Pure tests (`tests/menu-panel.test.ts`): the pause menu's panel is the same and inside the viewport at six sizes, and the scroll offset keeps the cursor row in view and the crop cuts the text to the view. For the start screen and lobby, the panel and text size are the same every time for a viewport and lie inside it at six sizes from 320x180 to 1920x1080, and the scroll window keeps the cursor row, the title and the hint at every cursor position. A manual check of the start list with many saved games.
- **REQ-9:** `npm run build` and `npm test` pass, and the stale-doc test passes.

### Open Questions
- **Which font (decided: VT323):** it must be fixed-width (the pages align with `padEnd`) and an OFL or similar licence. VT323 (OFL) is 0.4 em wide and small for its size, so `index.html` declares it with `size-adjust: 150%`, which makes it 0.6 em wide like the default monospace; no size in the game changes. Press Start 2P is a full em wide and would make every menu much wider.
- **Native size:** checked at 14 px and above in a headless browser; the touch labels and the Hud's smallest sizes (7 to 9 px) need a look on a phone.

### Where to start
- `src/main.ts:11`: the `new Phaser.Game` call. Load the font first (`document.fonts.load`, then create the game). `index.html`: add the `@font-face` and switch the touch label `font:` declarations to the theme's family.
- `src/entities/PauseMenu.ts:6-16` and `:180-203`: the constants to move into the theme, and the panel draw that becomes `drawPanel`. `src/entities/ResultsScreen.ts:6-14` and `:144-146` are the same pair. `src/entities/Hud.ts:7-16` and `:135-140` are the Hud strip's.
- Every other file that names `monospace`: `BestiaryPage`, `InventoryPage`, `ControlsPage`, `ShopPage`, `ChestPage`, `StatsPage` (`:14-15`), `TrialSelect`, `GoalPanel`, `StartScene.ts:38`, `LobbyScene.ts:83` and `AcademyScene.ts:426`. `src/state/enemy-types.ts` mentions it too: check whether it is a font or a word.
- `src/scenes/LobbyScene.ts:477-489`: `fit()` and its fixed `0.6`. `StartScene` has the same estimate in its own fit and wrap.
- Model the scan test on the existing doc tests (`tests/*.test.ts`, one file per suite, pure state only). `scripts/run-tests.mjs` finds new suites by name, so a new file needs no registration.
