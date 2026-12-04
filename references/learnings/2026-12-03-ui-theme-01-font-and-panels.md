# UI theme 01: Pixel font, shared theme and steady panels — 2026-12-03
**What was built:** one bundled pixel font and one theme module for every menu and screen, bevelled and shadowed dialog panels, and panels that keep one size: the start screen, lobby and pause menu no longer resize with their content or leave the viewport.

**Key decisions:**
- **VT323 with `size-adjust: 150%`** in `index.html`'s `@font-face`, plus ascent and descent overrides. The font is 0.4 em wide and small for its size, so this makes a character 0.6 em wide with monospace's line height, and no size, `padEnd` column or fit rule in the game had to change. `CHAR_WIDTH_EM` in the theme names that 0.6. Press Start 2P is a full em wide and would have widened every menu.
- **The font loads before the first scene** (`main.ts`, one second at most, `monospace` is the fallback). Top-level `await` does not build for Vite's default target, so the game starts from a `.then`.
- **`src/config/theme.ts` has no Phaser import:** `PALETTE` (Graphics numbers), `CSS` (Text strings), `FONT_FAMILY` and the pure `panelRects`. `src/entities/drawPanel.ts` draws them. `tests/theme.test.ts` scans `src/` for a font or one of these colours defined anywhere else.
- **The bevel sits inside the fill,** so content does not move. The Hud strip is not a dialog and only takes the theme's colours.
- **A panel's size comes from the viewport alone** (`menuPanel` in `state/menuPanel.ts`, with `MENU_SHAPE` and `PAUSE_SHAPE`). The play test found that the start screen's and lobby's `fit()` re-fitted the font to the content, and that the pause menu (the Start button's menu) sized itself from the current tab, so both jumped and ran off screen.
- **Scrolling, not scaling, for text.** Start screen and lobby: `windowLines` shows a window of the rows with the cursor row in view and "more above/below" lines. Pause menu: a page that is one block of text (`MenuPage.scrollText`: Stats, Bestiary, Controls) keeps its size and is clipped with `Text.setCrop` (`cropFor`), with `scrollFor` following the cursor row (`cursorBand`), a scroll bar and the wheel. Scaling the Bestiary down to fit made it about 8 px and unreadable. A page that is not text (the Inventory grid) is still scaled down to a floor of 8 px.

**Patterns introduced:**
- `MenuPage.scrollText` and `cursorBand` (optional), `lineBand` in `entities/textBand.ts`.
- Pure layout in `state/` (`menuPanel`, `windowLines`, `scrollFor`, `cropFor`) with the drawing left in the scene, so the layout is tested without Phaser.

**Not done / watch:** the shop, chest, Trial select and results panels still size themselves from their own content. A long saved-game row wraps back to the left margin until UI theme 02 builds rows and columns. A headless browser hangs once the Academy starts (also on `main`), so the pause menu was checked by hand.

**Links:** [PRD](../../docs/prds/completed/ui-theme-01-font-and-panels.md), [UI theme 02](../../docs/prds/completed/ui-theme-02-rows-and-screens.md), [Visual and HUD references](../documents/visual-references.md).
