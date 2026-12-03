# PRD: UI theme 02: Rows, columns and the start and lobby screens

Status: draft. 2026-12-03

### Problem
After [UI theme 01](completed/ui-theme-01-font-and-panels.md) the menus share a font and a theme, but they are still one block of white text per page. The selected row is marked only by a `> ` glyph, labels and values are padded with spaces, nearly everything is the same colour, and the start screen and lobby have no panel at all, though they are the first thing a player sees.

### Goal
A menu reads as a list of rows with a clear selection, labels and values in their own columns, and a small colour hierarchy. The start screen and lobby sit in the same panels as the pause menu.

Today the start screen is one text block whose font size is re-fitted to its content (`StartScene` and `LobbyScene` `fit`), so the menu changes size whenever the content changes, for example when a saved game is picked or a delete prompt shows, and a long list can run outside the viewport.

### Users & Roles
- **Every player**, on keyboard, pad, mouse and touch. The mouse and touch get a visible pressed state for the first time.

### Product Fit
Builds on the theme and `drawPanel` of [UI theme 01](completed/ui-theme-01-font-and-panels.md). It changes how pages are drawn and not what they do, so the pure menu state in `src/state/menu.ts` and each page's input rules stay as they are. [Visual and HUD references](../../references/documents/visual-references.md) ask for readouts that read at a glance.

### User Journeys Affected
No journey changes. The start screen, the lobby (join, clan and character seats), and each pause-menu page look different.

### Scope
**In scope**
- A row component the pages share: a filled highlight bar behind the selected row in the accent colour at low alpha, with a two-pixel marker on its left edge. It replaces the `> ` glyph.
- Label and value columns on the Stats, Bestiary and Controls pages, the start list and the lobby seats (the Inventory, Shop and Chest pages are grids, and keep their cells): labels left in the muted colour, values aligned at the right edge in the text colour, and a thin divider between sections.
- The colour hierarchy: accent for the selected row and tab, muted for labels and hints, the text colour for values, and good and bad colours only for numbers that are good or bad (a stat above its base, a price the player cannot pay).
- The start screen and lobby in a centred panel with a title, the same rows, and the hint line in the muted colour. Whelp setup in the lobby shows the whelp's drawing in a framed box.
- A pressed state for mouse and touch on rows and tabs, using the row component's highlight.

**Out of scope**
- Transitions and animation (a later change, once real art exists).
- New content, new pages or any text changes beyond the glyph and column changes above.
- Changing the keys, buttons or touch targets, or the pure menu state.
- A mouse hover cursor on rows. Click and press only.

### Requirements
- **REQ-1 Row highlight.** The selected row of every page that has a cursor is drawn with the highlight bar and marker, and the `> ` glyph and its padding are gone. The rows keep their order and the page keeps its measured size within one row of today's.
- **REQ-2 Columns.** The Stats, Bestiary and Controls pages, the start list and the lobby seats draw labels and values as separate texts in two columns, with values right-aligned, in place of `padEnd` strings. A value that is too long wraps inside its column and never overlaps the label.
- **REQ-3 Colour hierarchy.** Selected, label, value, hint, good and bad each use their theme colour. Good and bad are used only where the number carries that meaning, and the meaning is also in the text (a `+` or `-`, or a word), so colour is never the only signal.
- **REQ-4 Start and lobby panels.** The start screen and lobby draw in a centred `drawPanel` with a title row that stays, the rows between it and the hints (New game and the saved games, or the four seats), and the hints in the muted colour, which stay. The rows use the row component and keep their texts and input rules. A list too long for the panel scrolls between the title and the hints.
- **REQ-5 Whelp preview.** In the lobby, a seat that has chosen a clan shows that clan's whelp drawing in a framed box beside its row, from the same drawing the game uses. A seat with no choice yet shows an empty frame.
- **REQ-6 Press state.** A click on a row that a page selects (the Controls page) or on a tab shows the highlight on that frame, because the click selects it. Pages and screens that take no row clicks show none, and no page's click handling changes.
- **REQ-7 Fits.** Every page, the start screen and the lobby fit at 320, 640 and 1280 pixels wide, and the list screens scroll as they do now.
- **REQ-10 Steady size (built in UI theme 01, REQ-8).** The start screen and lobby panels have a size that depends only on the viewport. Pressing a key, moving the cursor, picking a saved game, showing the delete prompt or a message, or a seat joining or leaving never changes the panel's size or its text size, and the panel never extends past the viewport on any side (inside the safe area on a phone). Content taller than the panel scrolls within it, the cursor row stays visible, and a line above or below says there is more. The text size is chosen from the viewport once, on create and on resize, and not fitted to the content.
- **REQ-8 No logic change.** Pure menu and lobby state, and the tests that cover them, pass unchanged.
- **REQ-9 Docs.** `visual-references.md` describes the row component, the columns and the colour roles in a short section, and `controls.md` is unchanged.

### Edge Cases & Constraints
- **Long names and saved-game rows:** a row's value wraps or truncates in its column, and the start list keeps showing the rows around the cursor with a line for what is above and below.
- **Colour blindness:** good and bad never rely on colour alone (REQ-3), and the selection has a marker as well as a fill.
- **Content taller than the panel:** it scrolls, and the text is not shrunk to fit it. A viewport too small for the panel's minimum text size shrinks the text once for that viewport, never per frame.
- **Many players in the lobby:** four seats and their previews fit at the smallest size by shrinking the preview first, then the text.
- **Touch lists:** the rename and delete buttons for the start list keep their places and do not cover a row's value.
- **Device with no touch or mouse:** the press state simply never shows.
- **The preview drawing is missing for a clan:** the frame shows empty and the seat still works.

### Acceptance Criteria Per Requirement
- **REQ-1:** A pure test of the row layout (the row's rectangle for an index, a size and a scroll offset) and a manual check that every page highlights the same row the cursor is on.
- **REQ-2:** A pure test of the two-column layout: widths for a label and a value in a given width, with a long value wrapping inside its column. A manual check of the five pages.
- **REQ-3:** A test that the theme's good and bad roles are never the only difference between a good and a bad line (the text carries the sign or word). A manual check on a grey-scale screenshot.
- **REQ-4:** Menu tests for the start and lobby still pass. A manual check that every row and hint is still reachable by keyboard, pad and touch.
- **REQ-5:** A manual check that each clan's whelp shows in the lobby, and an empty frame with no choice.
- **REQ-6:** A manual check that a click on a Controls row and on a tab highlights it at once.
- **REQ-7:** Manual at the three widths, with a long saved-game list.
- **REQ-10 (built in UI theme 01):** A pure test that the panel rectangle and text size are the same for a short list, a long list, the delete prompt and a message at one viewport size, and that they stay inside it at 320x180 and 1280x720. A pure test of the scroll window: the cursor row is inside it for every cursor position. A manual check on a phone in landscape.
- **REQ-8:** `npm test` passes with no existing test changed.
- **REQ-9:** The stale-doc test passes and `visual-references.md` is current.

### Open Questions
- **How much of Inventory (decided):** its grid of cells is not a list of rows, so the grid, the Shop's grids and the Chest's grids are left alone. Their submenus draw the picked option with the highlight in place of the `> ` glyph, their detail text is muted, and the Shop's refusal is in the bad colour.
- **Order inside the slice:** the row list and the Stats page first, then the other pages, the start screen, and the lobby with its preview. That is the order it was built in.

### Where to start
- `src/entities/MenuPage.ts:50-82`: the `MenuPage` interface. A page's `measure` and `place` are where one text becomes rows. Add the shared row component beside it (for example `src/entities/MenuRows.ts`) and keep the rectangle maths pure in `src/state/` so it can be tested.
- `src/entities/StatsPage.ts:56-80`: the `padEnd` columns and `CURSOR_MARK`, the first page to convert and the model for the rest. Then `InventoryPage` (`:108-110`), `ShopPage`, `ChestPage`, `ControlsPage` (`:120`) and `BestiaryPage` (`:28`).
- `src/entities/PauseMenu.ts:206-225`: the tab loop, where the pressed state and accent go. `click` is already passed to the page at `MenuPage.ts:70`.
- `src/scenes/StartScene.ts:156-190`: `redraw` builds `head`, `rows` and `foot` as strings. Draw `rows` through the row component and keep the text builders. `src/scenes/LobbyScene.ts:308-335` is its `redraw`, and `:470-495` is `layout` and `fit`, which move into the panel. `fit` re-fits the font size to the text on every change, which is what makes the menu jump (`StartScene` has the same estimate at `:203`). Replace it with a size from the viewport and a scroll window over the rows (the start list already shows the rows around the cursor, `:177`).
- `src/config/whelp-art.ts` and `src/entities/Whelp.ts`: the whelp drawings the preview reuses.
- The theme module and `drawPanel` come from [UI theme 01](completed/ui-theme-01-font-and-panels.md), which must be merged first.
