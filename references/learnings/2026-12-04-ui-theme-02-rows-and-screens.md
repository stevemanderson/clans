# UI theme 02: Rows, columns and the start and lobby screens — 2026-12-04
**What was built:** menu pages drawn as rows with a highlight bar and label and value columns, a colour hierarchy, the start screen and lobby in one panel of rows with the title and hints pinned, and a framed whelp preview beside each lobby seat.

**Key decisions:**
- **Rows are separate texts, laid out by a pure module.** `state/menuRows.ts` (no Phaser) has `RowSpec` (line, row, gap, rule), row tops, the highlight cut to the view, `cursorBand` and `selectableIndex`. `entities/RowList.ts` draws them: a label text on the left, a right-aligned value text that wraps inside its own column, and a filled accent bar at low alpha with a 2 px marker for the selected row. Its texts are made up front, because a menu gathers a page's objects once.
- **Scrolling reuses the text clip.** A page with a `scroller` (a RowList) is clipped by `PauseMenu` with `setCrop` per text, and texts wholly outside the view stay hidden even when the page is shown again. The first and last selectable rows report a band that reaches the top and the end, so a heading above and lines below the cursor's reach can be scrolled to. Without that, the Stats page's resistances were unreachable.
- **`MenuScreen` is the start screen's and the lobby's panel:** three RowLists (title, rows, hints) in the fixed `menuPanel`. The rows scroll between a pinned title and pinned hints, and the hints are cut at the panel's edge. With pictures the box is as big as the room allows, so on a small screen the seats come before the hints.
- **The lobby preview is pure data and one drawing call.** `seatPreview` (in `state/characters.ts`) says which whelp a seat shows: a clan seat's choice, a character's own clan, sex and level, a guest's seat, and null before a clan is chosen. `WhelpPreview` draws the game's own drawing and colours at the stage the level gives, scaled to the box.
- **Grids were left alone.** The Inventory, Shop and Chest cells are not rows. Their submenus draw the picked option with `drawOptionHighlight` in place of the `> ` glyph, their detail text is muted, and the Shop's refusal is its own text in the bad colour.
- **Colour is never the only sign.** Green marks a total with a bonus (the bracket carries the `+`), a ready seat and a haste line. Red marks refusals and errors, and the words say what went wrong. Accent marks the selection, headings and the next step.
- **The Bestiary's rows are checked against its lines.** `bestiaryRows` sits beside `bestiaryLines`, and a test says they hold the same content, so the existing tests stand.
- **The pause menu's tab row is fitted once at the base size,** so a page scaled to fit (the Inventory grid) does not shrink the tabs.
- **The press state became selection.** A click that a page handles (Controls) or on a tab selects it, so the highlight shows at once. Pages with no row clicks show none, and no click handling changed.

**Patterns introduced:**
- `MenuPage.scroller` (`PageScroller`: `lineHeight`, `clip`) beside `scrollText`.
- `MenuScreen`, `RowList`, `WhelpPreview`, `drawScrollbar` and the `sessionRowParts` split of a saved-game row.

**Not done / watch:** at 320x180 the lobby shows two seats and cuts the rest. The Inventory's two-line slot labels touch the bottom of their boxes (probably older than this slice). The Shop and Chest were not opened in the game. A saved-game row with a long detail wraps in its right column.

**Testing note:** the real game can be driven in headless Chromium over the DevTools protocol, with `indexedDB` hidden so the saves fall back to local storage, and browser prompts (the character name) answered by the driver. Without answering the prompt the page hangs.

**Links:** [PRD](../../docs/prds/completed/ui-theme-02-rows-and-screens.md), [UI theme 01](2026-12-03-ui-theme-01-font-and-panels.md), [Visual and HUD references](../documents/visual-references.md).
