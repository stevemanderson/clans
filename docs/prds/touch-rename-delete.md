# PRD: Touch rename and delete

Status: draft. 2026-12-02

### Problem
A phone cannot rename or delete a saved game or a character. Both are done with the previous-tab and next-tab actions (Q and R on a keyboard, LB and RB on a pad), and the touch layout has no control for either. At the limit of 20 saved games or 40 characters a touch player cannot free a slot, so new saves fail.

### Goal
A touch player can rename and delete a saved game on the start screen, and rename and delete a character in the lobby, as a keyboard player can.

### Users & Roles
- **A player on a phone or tablet**, who today can resume a game and make a character but cannot rename or delete either.

### Product Fit
Finishes [Persistence](completed/persistence.md) for touch. It follows [Mobile touch controls](completed/mobile-touch-controls.md): one overlay, one table that says where each control sits, and the actions reaching the game through the same device frame as a key. It does not change [Two players on one touch screen](shared-touch-screen.md); a second touch seat would need the same buttons.

### User Journeys Affected
The start screen's list and the lobby's character step, on a touch device. No other screen changes.

```mermaid
flowchart TD
    list["Start screen: saved games"] -->|"RENAME"| ask["Name prompt"]
    list -->|"DELETE"| confirm["Delete? USE to delete, BACK to keep"]
    seat["Lobby: a character on the seat"] -->|"RENAME"| ask
    seat -->|"DELETE"| confirm
    confirm -->|"USE"| gone["Removed, or the reason it cannot be"]
    confirm -->|"BACK"| list
```

### Scope
**In scope**
- Two buttons in the touch layout, RENAME and DELETE, that press the previous-tab and next-tab actions.
- Showing them only where they do something: on the start screen with a saved game under the cursor, and in the lobby with a character under the touch seat's cursor, and not while a delete is asking.
- A hint on those two screens that names the buttons on touch, and the keys and pad buttons otherwise.
- The control table and its generated reference document, updated.

**Out of scope**
- Tapping a row to select it, or long-press. The list is moved with the stick and USE, as now.
- The pause menu's tabs, which are tapped as now.
- A second touch seat ([Two players on one touch screen](shared-touch-screen.md)).
- Changing how rename (a browser prompt) or delete (asks first) work.

### Requirements
- **REQ-TRD-1** The touch layout has a RENAME button for the previous-tab action and a DELETE button for the next-tab action. Neither overlaps another control, and both pass the layout check.
- **REQ-TRD-2** The two buttons are hidden by default and in play. A scene shows them only while its screen has something to rename or delete: the start screen with a saved game under the cursor and no delete asking, and the lobby with a character shown on the touch seat and no delete asking. Nothing else in the game reads the two actions during play.
- **REQ-TRD-3** Pressing RENAME on the start screen or in the lobby acts as Q does there, and pressing DELETE acts as R does there, with the same prompt, the same ask-first delete and the same refusal reasons.
- **REQ-TRD-4** The hint on the start screen and the lobby names RENAME and DELETE on a touch device, and Q and R (LB and RB on a pad) on any other.
- **REQ-TRD-5** The control table's touch entry for both actions says the buttons and the tapped tab, and the controls reference document is regenerated from it.
- **REQ-TRD-6** The HIDE toggle hides the two buttons with the rest, and they come back with SHOW.

### Edge Cases & Constraints
- **A phone in landscape** has little room. The buttons are placed with the same vh sizing as the others, in the clear space beside MENU on the left, and sit under the HUD strip as the others do.
- **A press that arrives as a screen changes** must not rename or delete on the next screen: the buttons are hidden as the scene shuts down, and a button held across a scene change is not a new press (as for the keyboard).
- **A touch device with no saved games or characters** never shows the buttons.
- **A resume lobby** (seats waiting) has nothing to rename; the buttons show only while a seat that lost its character is choosing one.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-TRD-1 | Test: the shipped layout passes `validateTouchLayout` and holds RENAME for `tabPrev` and DELETE for `tabNext`. |
| REQ-TRD-2 | Tests: a pure function over the start screen's state and the lobby's seat state says when the buttons show, true for a saved game or a character under the cursor, false for New game, Make a character, Play a guest, a delete asking, and a busy seat. |
| REQ-TRD-3 | By eye on a phone or `?touch=1`: rename and delete a saved game and a character, including the delete refused for a character a saved session names. |
| REQ-TRD-4 | Test: the hint text for touch and for not touch. |
| REQ-TRD-5 | `npm test`: the controls document matches the table. |
| REQ-TRD-6 | By eye: HIDE hides them, SHOW restores them. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- Is a tap on a row worth adding later, so a thumb can pick a saved game without the stick?

### Where to start
- `src/config/touch.ts`: `TOUCH_LAYOUT` (line 33). Add the two buttons on the left, beside MENU (`edge 3, lift 36, size 12`), for example `edge 18` and `edge 33` at `lift 36`, and check them with `validateTouchLayout` and `tests/stick.test.ts`. Both actions already have a touch entry in `src/config/input.ts` (lines 55 and 56), whose text changes.
- `src/input/TouchControls.ts`: buttons are built from the layout in the constructor and kept in `buttons` (`setCooling` at line 78 toggles a class on one). Add a method like `setListButtons(show)` that toggles a class on the two, hidden by default in the page's CSS, and release them when hidden. Find the CSS beside `.cooling` (`index.html` or the touch stylesheet).
- `src/scenes/StartScene.ts`: `update` knows `this.state` and `this.saved`. `src/scenes/LobbyScene.ts`: the touch seat is `this.joined.find(e => e.device === TOUCH_DEVICE)`. Each calls `touchControls()?.setListButtons(...)` once a frame from a pure rule, and `false` on `SHUTDOWN`.
- The pure rule and the hint text go in `src/state/session.ts` and `src/state/characters.ts` (they hold `StartState` and `SeatState`), with tests in `tests/session.test.ts` and `tests/characters.test.ts`.
- `src/config/controls-doc.ts` and `tests/controls.test.ts`: `npm run controls:doc` regenerates `references/documents/controls.md`.
