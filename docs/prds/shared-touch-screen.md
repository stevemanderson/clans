# PRD: Two players on one touch screen

Status: draft. 2026-12-01

### Problem
A tablet on a table has room for two players, but [Mobile touch controls](completed/mobile-touch-controls.md) gives the screen to one touch device. Two people on one tablet have to find a pad or a keyboard.

### Goal
Two people play on one touch screen, each in their own half, as two separate whelps with their own clan.

### Users & Roles
- **Two players sharing a tablet**, landscape. It also works on a large phone but is cramped there.

### Product Fit
Same-screen multiplayer already treats every device as its own whelp (`completed/same-screen-multiplayer.md`). A second touch seat is a second device, so lobby, party, menus and the four-whelp cap need no new rule.

### User Journeys Affected
The lobby gains a touch-players choice.

```mermaid
flowchart TD
    L["Lobby on a touch screen"] --> M{"Touch players"}
    M -->|"1"| S["Full layout: both sticks and four buttons"]
    M -->|"2"| D["Split screen: left seat and right seat, compact layout each"]
    D --> J["Each seat joins and locks a clan on its own"]
```

### Scope
**In scope**
- A one-or-two choice in the lobby, a second touch device `touch:2`, a compact split layout, and touches and taps that stay on their own side.

**Out of scope**
- More than two seats, two seats in portrait, and an aim control for the compact layout (aim follows movement).
- Saving the choice between visits.

### Requirements
- **REQ-SHARE-1 Seats.** With two touch players chosen, a second touch device `touch:2` exists beside `touch`, which becomes the left seat. Each seat is a device like any other: its own lobby slot, clan, whelp, bed, chest and menu, with a place in the four-whelp cap.
- **REQ-SHARE-2 Choice.** The choice shows in the lobby only on a touch screen, defaults to one, and is set by a tap. It can change only while no touch seat has joined. It is not saved between visits.
- **REQ-SHARE-3 Compact layout.** With two seats the screen splits down the middle. Each seat has a move stick, ATTACK, USE, BACK and MENU on its own outer edge, and no aim stick: aim follows the whelp's last movement, as it does for a whelp that has never aimed with a stick or mouse (REQ-43). The compact layout is data beside the full layout.
- **REQ-SHARE-4 Touches stay on their side.** A touch that starts in the left half belongs to the left seat for as long as it is held, even when it is dragged across the middle. Likewise the right.
- **REQ-SHARE-5 Taps by side.** A menu tap acts only for the seat whose half it lands in, and only when that seat owns the open menu or page (REQ-TOUCH-11).
- **REQ-SHARE-6 Hide and rotate.** The hide button from [Touch hide toggle](completed/touch-hide-toggle.md) hides both seats' controls. Portrait shows the rotate hint (REQ-TOUCH-19) for both.
- **REQ-SHARE-7 Room.** On a 640 by 360 viewport the controls of both seats fit with every target at least 44 CSS pixels, the middle third of the screen stays clear, and no joined whelp's strip text is covered.

### Edge Cases & Constraints
- The lobby refuses a change of seats while a touch seat has joined, so a seat never vanishes with its whelp.
- Two seats on a phone-size screen are a known limit. REQ-SHARE-7 is the floor, and a tablet is the target.
- One seat and a pad, or two seats and two pads, are fine, up to the cap of four.
- `pointercancel` releases only that seat's stick or button.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-SHARE-1, REQ-SHARE-2 | In the lobby on a touch screen, choose two: each seat joins and locks a clan on its own, and four devices fill the cap. Change the choice after a seat has joined: refused. On a desktop the choice is absent. |
| REQ-SHARE-3 | Two seats walk and attack at the same time, each whelp aiming where it last moved. A test checks both layouts parse and name only known actions. |
| REQ-SHARE-4, REQ-SHARE-5 | Drag a stick across the middle: it stays on its seat. A tap in the right half does nothing while the left seat owns the menu. |
| REQ-SHARE-6, REQ-SHARE-7 | Hide hides both seats. Portrait shows the hint. Screenshot at 640 by 360 with four whelps: targets at least 44 px, middle third clear, no strip covered. |
| All | `npm test` and `npm run build` pass. Play with one seat is unchanged. |

### Open Questions
1. Does a two-seat game need an aim control? If aim-follows-movement plays badly on a tablet, a tap-to-aim or a small aim pad per seat is a later PRD.

### Where to start
Build after [Mobile touch controls](completed/mobile-touch-controls.md) and [Touch hide toggle](completed/touch-hide-toggle.md) have merged.
- `src/config/players.ts:7` and `src/state/players.ts:15`: add the second touch device id beside `KEYBOARD_DEVICE`. `labelFor` in `src/scenes/LobbyScene.ts:138` labels it.
- The lobby text in `LobbyScene.redraw` gets the touch-players row, and its tap goes through the touch frame's `pointerPressed`.
- `src/config/touch.ts` (new in the touch PRD): add the compact layout beside the full layout, and a validator over both.
- `src/input/InputActions.ts`: the touch source (new in the touch PRD) becomes keyed by seat. The stick maths is in `src/state/stick.ts`.
