# PRD: Same-screen multiplayer 01 — Join and per-device input

Status: draft. 2026-11-29

### Problem
The Academy has one whelp driven by one input source. A second person cannot join with a second controller or the keyboard, so the rest of the series has nothing to build on.

### Goal
While in the Academy, a device that has not joined presses its join input and gets its own whelp, up to four whelps in all. Each whelp is moved and given menu input only by its own device.

### Users & Roles
- **Player:** joins with a joystick or the keyboard, one device per player.
- **Designer (Steve):** can check the join and input rules with two devices before the camera and HUD work.

### Product Fit
The first slice of the series in `same-screen-multiplayer.md`. It makes several people able to play one world, which the stack reference lists as part of the game.

### User Journeys Affected
Adds **Academy: join a second player** (new), and extends **Academy: first encounter** when a player arrives after the first whelp is in play.

```mermaid
flowchart LR
    play[Academy with one or more whelps] --> press[Unjoined device presses join]
    press --> cap{Fewer than four whelps?}
    cap -- no --> full[Join refused, message shown]
    cap -- yes --> spawn[New whelp appears at the gate]
    spawn --> play
    play -- joystick unplugged --> idle[Its whelp stands still, marked on the HUD]
    idle -- same joystick plugged back in --> play
```

### Scope
**In scope:**
- Joining mid-game with the join input on a device that has not joined: the confirm button on a joystick (A), or the confirm key on the keyboard (Enter or E).
- Up to four whelps, counting joysticks and the keyboard together.
- Per-device input: each whelp is moved and attacked only by its own device, and the menu opens for everyone from any joined device.
- A joystick that disconnects freezes its whelp in place until the same joystick reconnects.

**Out of scope:**
- The shared camera and the HUD strips (slice 02). Until slice 02, the camera follows the centre of the living whelps at the current zoom, and a whelp may be off-screen.
- Per-whelp progression and respawn (slice 03). Until slice 03, creatures and XP stay as they are in the single-player Academy.
- Two players on one keyboard.

### Requirements
- **REQ-28:** A device that has not joined joins by pressing its join input while in the Academy: the confirm button on a joystick, or the confirm key on the keyboard. It gets a new whelp at the gate. A device that has joined cannot join again.
- **REQ-29:** At most four whelps are in the game, counting joysticks and the keyboard together. A join attempt when four are present is refused, and the device is told why on screen.
- **REQ-30:** Each joined whelp is moved, attacked and given menu input only by its own device. No device controls another player's whelp.
- **REQ-36:** The join input and the menu input are different, so a player can join and open the pause menu without conflict. Any joined device's menu button or key opens the pause menu for everyone. The device that opened it drives its tabs.
- **REQ-37:** A joystick that disconnects leaves its whelp in place, unable to move or attack. Plugging the same joystick back in resumes that whelp. Other whelps keep playing.

### Edge Cases & Constraints
- Two devices press join in the same frame: both join if the cap allows, and the cap is never exceeded.
- A new whelp spawns on an open tile near the gate that no other whelp or obstacle occupies. Two whelps may stand on the same tile only if no open tile is free.
- No whelp is pushed into an obstacle (PRD 05 applied to each whelp).
- The keyboard never disconnects mid-game, so REQ-37 applies only to joysticks.

### Acceptance Criteria Per Requirement
- **REQ-28:** Press the confirm button on a joystick: a whelp appears at the gate. Press the confirm key on the keyboard: a second whelp appears. Press join again on either device: nothing changes.
- **REQ-29:** With four whelps in, a fifth device presses join: it is refused and the on-screen message appears.
- **REQ-30:** Each device moves only its own whelp. The keyboard's keys move only the keyboard's whelp, and the joystick moves only its own whelp.
- **REQ-36:** Open the pause menu from a joined joystick or the keyboard: play freezes for all whelps. The tabs respond only to the device that opened it.
- **REQ-37:** Unplug a joystick mid-move: its whelp stops. Plug it back in: the whelp resumes.

### Open Questions
- **Who starts the game.** Proposed: the Academy opens with one whelp, driven by the keyboard or by the first joystick that presses a button. Confirm this, since it sets how the first join works.
- **Join input on joysticks.** Proposed: the A button, since menu is Start. Confirm on the SN30 Pro, whose button indices differ (PRD 03 overrides).
