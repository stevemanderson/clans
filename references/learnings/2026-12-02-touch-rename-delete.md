# Touch rename and delete — 2026-12-02
**What was built:** RENAME and DELETE buttons in the touch layout, which press the previous-tab and next-tab actions, shown only on the start screen with a saved game under the cursor and in the lobby with a saved character on the touch seat. A phone can now free a slot at the 20-session and 40-character limits.

**Key decisions:**
- **The buttons are the existing actions,** not new ones. Keyboard Q and R, pad LB and RB, and these buttons all reach the scenes as `tabPrev` and `tabNext`, so rename, the ask-first delete and every refusal work unchanged.
- **`onDemand` on a touch button:** hidden by CSS (`.touch-on-demand`) until a scene calls `TouchControls.setListButtons(true)`. They do nothing in play, so they would only clutter it. `setListButtons(false)` also lets go of them, so a press that was down when they hid is not left held.
- **The rule for showing is pure and tested:** `startListActions` (a saved game under the cursor, no delete asking) and `seatListActions` (a saved character on the seat's `pick` stage, not Make a character, Play a guest, a delete asking, ready or busy). The scenes only call them once a frame and turn the buttons off on shutdown.
- **The hint names the buttons on touch and the keys elsewhere** (`startListHint`, `characterHint`), chosen by whether the touch overlay exists.
- **The HIDE toggle still hides them,** since the existing hide rule covers every `.touch-button`, and the on-demand rule sits before it in the stylesheet so it cannot override it.
- **The pause menu is unchanged:** its tabs are still tapped. The control table says both.

**Patterns introduced:**
- `TouchButton.onDemand` in `config/touch.ts` and `TouchControls.setListButtons`.
- The tests that said tab switching has no button now say the only tab buttons are the on-demand ones.

**Files changed:** `src/config/touch.ts`, `input.ts`, `src/input/TouchControls.ts`, `index.html`, `src/state/session.ts`, `characters.ts`, `src/scenes/StartScene.ts`, `LobbyScene.ts`, `references/documents/controls.md` (regenerated), `tests/stick.test.ts`, `session.test.ts`, `characters.test.ts`.

**Links:** [PRD](../../docs/prds/completed/touch-rename-delete.md), [Persistence 03](2026-12-02-persistence-03-characters.md). Placement (left, beside MENU) was not checked on a phone, only against the layout's overlap check.
