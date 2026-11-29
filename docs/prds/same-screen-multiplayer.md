# PRD: Same-screen multiplayer

Status: draft. 2026-11-29

### Problem
The Academy is built for one player with one whelp. The design calls for same-screen multiplayer, and the POC overview lists it as a later slice, but nothing lets a second player join with a second controller or the keyboard.

### Goal
Up to four players, each on their own device (a joystick or the keyboard), play the Academy together on one shared screen. A player joins by pressing the join input on a device that has not joined yet, and gets their own whelp. Each whelp grows, fights and carries items separately from the others.

### Users & Roles
- **Player:** one person per device, sitting together at one screen.
- **Designer (Steve) and playtesters:** need to judge whether shared-screen play is fun and readable with two to four whelps.

### Product Fit
The stack reference describes the game as a "top-down, pixel-art RPG with same-screen multiplayer". This series is that feature. Assumptions drawn from the design brief, not from a product-goals document (none exists yet):
- Players share one screen and one world, not split screens.
- Each player's whelp has its own growth, so joining a friend does not dilute anyone's progress.
- The Academy remains the only territory. Multiplayer does not add clans, a coliseum or online play.

### User Journeys Affected
Adds a new journey, **Academy: join a second player**, and extends **Academy: first encounter** (PRD overview) for players who arrive after the first whelp is already in play. Each slice's PRD carries the flowchart for the steps it changes.

```mermaid
flowchart LR
    play[Academy with one or more whelps] --> press[Unjoined device presses join]
    press --> cap{Fewer than four whelps?}
    cap -- no --> full[Join refused, message shown]
    cap -- yes --> spawn[New whelp appears at the gate]
    spawn --> shared[Shared camera fits every whelp]
    shared --> play
    play -- joystick unplugged --> idle[Its whelp stands still, marked on the HUD]
    idle -- same joystick plugged back in --> play
```

### Scope
**In scope (the series):**
- Up to four whelps on one shared screen, one per joined device: a joystick or the keyboard.
- Joining mid-game by pressing the join input on a device that has not joined.
- Per-whelp input, so each whelp is moved and fought only by its own device.
- One shared camera that keeps every living whelp on screen.
- Per-whelp HP, level, XP, stat points, inventory and loot.
- Creatures shared by all whelps.
- Per-whelp defeat and respawn. The game never ends because one whelp falls.
- A HUD strip per joined whelp.
- A joystick that disconnects leaves its whelp standing in place until the same joystick reconnects.

**Out of scope (later work):**
- Two players on one keyboard. The keyboard is one device and joins as one player.
- Split-screen (each player with their own camera).
- Online or networked play.
- Shared inventory, shared XP or a party pool.
- Players leaving for good mid-game, and a rejoin with a new whelp.
- Per-player pause menus. One pause freezes the whole world.
- Creature AI changes for group play beyond "nearest whelp".
- Any territory other than the Academy.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. Requirement IDs run on through the series (REQ-28 to REQ-37), so each stays unique.

| # | PRD | Adds |
|---|---|---|
| 01 | [Join and per-device input](completed/same-screen-multiplayer-01-join-and-input.md) | Joining, up to four devices, each whelp driven by its own device |
| 02 | [Shared camera and HUD strips](completed/same-screen-multiplayer-02-shared-camera-and-hud.md) | One camera for all whelps, one HUD strip per whelp |
| 03 | [Per-whelp progression and respawn](completed/same-screen-multiplayer-03-per-whelp-progression.md) | Own XP, loot and respawn for each whelp; shared creatures |

### Requirements
Carried by the three slice PRDs above:
- REQ-28 to REQ-30, REQ-36, REQ-37: slice 01.
- REQ-31, REQ-34: slice 02.
- REQ-32, REQ-33, REQ-35: slice 03.

### Edge Cases & Constraints
- Performance: 60 fps on a mid-range laptop with four whelps and the creatures on screen.
- A single joystick or a single keyboard must each be able to play the whole loop at every slice.
- Per-whelp state lives in plain state, not in Phaser objects, so the rules stay testable (stack decision).

### Acceptance Criteria Per Requirement
Each slice's PRD states the criteria for its own requirements. The series is done when slice 03 is merged and the join-and-play loop works with two to four devices from a fresh page load.

### Open Questions
- **Who starts the game.** Proposed: the Academy opens with one whelp, driven by the keyboard or by the first joystick that presses a button. Carried by slice 01.
- **Zoom floor.** Carried by slice 02.
- **Kill credit, respawn timer and tuning.** Carried by slice 03.
