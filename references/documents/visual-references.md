# Visual and HUD references

The style references for the Academy POC. They are reference screenshots of third-party games, used only for layout and feel. No art, sprite or screenshot is copied into the repo.

## Secret of Mana (bottom party strip)

- A strip along the bottom of the screen with one slot per party member: a portrait, the HP as a bar with numbers, a charge gauge, and the level with an XP bar.
- Used for: the bottom HUD in PRD 04.
- Why: it reads at a glance, and it leaves the play area clear.

## A Link to the Past (top status area)

- A compact top-left status area: a vertical gauge for energy or magic, an equipped-item slot, counters for currency and keys, and a row of hearts for HP.
- Used for: the later top status area (items and currency). The POC does not build it yet.
- Why: it keeps the most important readouts in one corner, where the eye already looks.

## Theme and font

- `src/config/theme.ts` holds every colour (`PALETTE` for Graphics, `CSS` for Text), the font (`FONT_FAMILY`), `CHAR_WIDTH_EM` and the panel rectangles (`panelRects`). `src/entities/drawPanel.ts` draws them. No other file defines a font or one of these colours. `tests/theme.test.ts` scans for it.
- The font is VT323 (SIL Open Font License), bundled in `public/fonts/` with its licence. `index.html` declares it with `size-adjust: 150%` and ascent and descent overrides, so a character is 0.6 of the font size wide and a line is as tall as the default monospace. Every size and fit rule written for monospace therefore holds, and `padEnd` columns still line up. `src/main.ts` waits for the font (one second at most) before the first scene, and `monospace` is the fallback.
- A dialog panel has a one-pixel edge, a bevel inside the fill (light top and left, dark bottom and right) and a drop shadow. The bevel is inside the fill, so content does not move. The Hud strip is not a dialog and keeps its own shape.
- The pause menu (`PauseMenu.redraw`) has one panel size for every tab (`menuPanel` with `PAUSE_SHAPE`), and a page never sizes the panel. A page that is one block of text (Stats, Bestiary, Controls: `MenuPage.scrollText`) keeps its text size and scrolls when it is taller than the panel: `PauseMenu` clips the text with `Text.setCrop` (`cropFor`), keeps the cursor row in view (`cursorBand`, `scrollFor`), draws a scroll bar, and scrolls on the wheel, and on up and down for a page with no cursor. Any other page (the Inventory grid) that does not fit is scaled down a pixel at a time to a floor of 8 px.
- The start screen and lobby draw in one panel (`src/state/menuPanel.ts`, `menuPanel`) whose size and text size come from the viewport alone, so the menu never changes size with its content. A list too long for it scrolls inside (`windowLines`: the cursor row stays in view, with a line each for the rows above and below). Never fit the text size to the content.

## Rows, columns and colour roles

- A page of rows (`src/entities/RowList.ts`, laid out by the pure `src/state/menuRows.ts`) is lines, label and value rows, gaps and rules, drawn as separate texts. A selected row has a filled bar in the accent colour at low alpha with a 2 px marker on its left, in place of a `> ` glyph. Labels are muted on the left and values are right-aligned, and a value too long for its column wraps inside it. The Stats and Controls pages, the start list and the lobby seats use it, and the Bestiary uses it for the selected monster's stats beside its grid of portraits (`BestiaryPage`, which scrolls itself when taller than the panel). The Inventory, Shop and Chest pages are grids, so only their submenu's picked option takes the highlight (`drawOptionHighlight`). The Chest page shows the cursor's item (name and stats) in a fixed four-line block under the bag grid, and the mouse moving over a cell moves its cursor (`MenuPresses.hover`, which only the Chest page reads so far).
- The first and last selectable rows report a scroll band that reaches the top and the end of the list (`cursorBand`), so a heading above and lines below the cursor's reach can be scrolled to.
- Colour roles: accent for the selected row, headings and the thing to do next (the start prompt, points to spend); muted for labels and hints; the text colour for values; good for a total with a bonus (`5 (+3)`), a ready seat and a haste line; bad for a refusal or an error. The words always say the same thing, so colour is never the only sign.
- The start screen and the lobby are drawn by `MenuScreen`: the title and the hints stay and the rows scroll between them. The lobby shows each seat's whelp in a framed box (`WhelpPreview`, from the same drawing and colours the game uses, at the stage the seat's level gives), empty until a clan is chosen.

## Decisions to keep

- Pixel art stays crisp (see the POC overview, PRD 01).
- The HUD is fixed to the screen, not the world (PRD 04).
- Use the layouts as patterns only. Placeholder portraits and icons are coloured shapes until a real art pipeline exists.
