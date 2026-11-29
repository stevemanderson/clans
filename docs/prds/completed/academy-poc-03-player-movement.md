# PRD: Academy POC 03 — Player movement and input

Status: completed. 2026-11-29

### Problem
The whelp is on the map but cannot be moved. Controls are needed on both keyboard and gamepad, and they must not be wired into the game logic directly.

### Goal
The player moves the whelp in eight directions with a keyboard or a gamepad, stays inside the map, and every control goes through named input actions.

### Users & Roles
- **Player:** moves the whelp with a keyboard, or with a gamepad on a phone or Switch-style controller.
- **Developer:** can remap controls without touching game logic.

### Product Fit
Movement is the basis of the free-roaming, top-down exploration the game is built on.

### User Journeys Affected
Extends "Open game, arrive in the Academy": the player now moves around after arriving.

### Scope
**In scope:** eight-way movement; keyboard (arrow keys and WASD); a connected gamepad (left stick and D-pad); an input action map (move, attack, menu, confirm/cancel); map boundary limits on movement.
**Out of scope:** obstacles (PRD 05). The attack and menu actions are mapped here but do nothing until PRDs 07 and 09.

### Requirements
- **REQ-9:** The whelp moves in eight directions with the keyboard (arrow keys and WASD) and with a connected gamepad (left stick and D-pad).
- **REQ-10:** Movement is driven by named actions (move, attack, menu, confirm/cancel). Keyboard and gamepad both feed the same actions, and game logic never reads a raw key code or button index.
- **REQ-11:** The whelp cannot leave the map boundary.

### Edge Cases & Constraints
- Diagonal speed is not faster than straight speed.
- A gamepad disconnecting mid-play leaves the keyboard working and does not freeze the game.
- Gamepad stick drift below a small dead zone does not move the whelp.
- Keyboard and gamepad used together: the stronger input wins, with no stutter.

### Acceptance Criteria Per Requirement
- **REQ-9:** Hold each of the 8 directions on the keyboard and on a gamepad: the whelp moves that way.
- **REQ-10:** Code review: no game logic reads a key code or gamepad index. Remapping the action map changes the control without a logic change.
- **REQ-11:** Hold a direction into the boundary: the whelp stops at its edge.
- Disconnect the gamepad while moving: keyboard control still works.

### Open Questions
- Movement speed is a placeholder. Playtesting will tune it.
