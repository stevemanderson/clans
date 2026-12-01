# PRD: Touch hide toggle

Status: draft. 2026-12-01

### Problem
The on-screen sticks and buttons from [Mobile touch controls](completed/mobile-touch-controls.md) always cover part of a small screen. A player who only wants to look at the map, read the HUD or tap through a menu cannot get them out of the way.

### Goal
One tap hides the touch controls and one tap brings them back. The choice is still there on the next visit.

### Users & Roles
- **Phone and tablet players**, mostly on small screens.

### Product Fit
Uprite Royale has the same button (`btn-hide`) for the same reason. It touches only the overlay, never game logic, so it fits the rule that the overlay is not part of the game or HUD cameras.

### User Journeys Affected
Play on a touch screen gains one control.

```mermaid
stateDiagram-v2
    [*] --> Shown
    Shown --> Hidden: tap HIDE
    Hidden --> Shown: tap SHOW
```

### Scope
**In scope**
- A HIDE and SHOW button on the touch overlay.
- The shown or hidden state saved on the device.

**Out of scope**
- Hiding on its own when a pad connects, moving or resizing controls, and a per-button toggle.
- Two touch seats (see [Two players on one touch screen](shared-touch-screen.md), which reuses this button).

### Requirements
- **REQ-HIDE-1 Hide button.** A small button on the touch overlay hides every other touch control (sticks and buttons) and leaves only a SHOW button. Tapping SHOW brings them back. The button sits in a corner clear of the HUD strip text.
- **REQ-HIDE-2 While hidden.** Hidden controls draw nothing and take no touches, so a tap anywhere reaches the canvas as a menu tap (REQ-TOUCH-10). The touch device stays in the party and its whelp does not leave. Every stick and button held at that moment is released, so the whelp does not keep running.
- **REQ-HIDE-3 Remembered.** The state is saved on the device and restored on the next visit. A missing, unreadable or blocked store means shown, and the game still starts.

### Edge Cases & Constraints
- A touch cancelled by hiding must not fire a press for its button.
- With storage blocked (a private window) the state lasts for the session only.
- The button is part of the overlay, so it is absent on a desktop (REQ-TOUCH-1).

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-HIDE-1 | Tap HIDE: sticks and buttons vanish, SHOW stays and does not cover HUD text at 640 by 360. Tap SHOW: all return. |
| REQ-HIDE-2 | Hold the move stick, tap HIDE with another finger: the whelp stops. With the pause menu open and controls hidden, a tap on a tab acts. The party and whelp are unchanged. |
| REQ-HIDE-3 | Hide, reload: still hidden. Corrupt the stored value: shown. Block storage: still plays. A unit test covers the load and save over an injected store. |

### Open Questions
1. Should the SHOW button fade after a few seconds, so it covers less?

### Where to start
Build after [Mobile touch controls](completed/mobile-touch-controls.md) has merged.
- The overlay: `src/input/TouchControls.ts` and its markup and CSS in `index.html` (both new in the touch PRD). Model: `btn-hide` in `../uprite-royale/public/src/touch.js` and `#touch-ui.collapsed` in its `public/index.html`.
- The saved flag: a small pure `loadFlag` and `saveFlag` over an injected `Storage` in `src/state/`, with a test in `tests/` added to the `test` script in `package.json`. The remap PRD's layout store can reuse it.
