# Touch hide toggle — 2026-12-01
**What was built:** A HIDE / SHOW button in the top-right corner of the touch overlay. Hiding adds `touch-hidden` to `#touch-ui`, and CSS removes the sticks and buttons from view and from hit testing, so a tap reaches the canvas as a menu tap. The state is saved on the device and restored on the next visit.

**Key decisions:**
- The button is not in `TOUCH_LAYOUT`: it is not a game control, has no action, and must stay when the rest goes. `TouchControls.buildToggle` makes it.
- Hiding calls `releaseAll()` first. Each stick and button registers a reset, so its stored pointer id is cleared too; with only the held sets cleared, a control whose `pointerup` went to a hidden element would ignore the next touch. Nothing is latched, so no press fires.
- The party and whelp are untouched: the touch device still exists, only the DOM is hidden.
- `src/state/flag.ts` (`loadFlag`, `saveFlag`) is pure over an injected `{getItem, setItem}`. Missing, corrupt, absent or throwing stores give the fallback (shown) and never throw. The key is `clans.touchHidden`, stored as `1` or `0`. The remap PRD's layout store can reuse it.
- The top-right corner is clear of the HUD strip, which is at the bottom.

**Not verified here:** a tap on a real phone, SHOW covering menu content at the top right on a small screen, and the saved state across a real reload. Only the flag logic is unit tested and the type check passes. Open question left: whether SHOW should fade.

**Files changed:** `src/state/flag.ts`, `tests/flag.test.ts` (new); `src/input/TouchControls.ts`, `index.html`, `package.json`.

**Links:** [PRD](../../docs/prds/completed/touch-hide-toggle.md), [Mobile touch controls](2026-12-01-mobile-touch-controls.md)
