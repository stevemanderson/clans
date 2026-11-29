# PRD: Same-screen multiplayer 01 — Lobby, join and per-device input

Status: built, awaiting merge. 2026-11-29

### Problem
The Academy has one whelp driven by one input source. A second person cannot join with a second controller or the keyboard, so the rest of the series has nothing to build on.

### Goal
The game opens on a lobby where up to four devices join. Any joined device starts the game, and each joined device gets its own whelp. Each whelp is moved, attacked and given menu input only by its own device. A device can still join mid-game, up to four whelps in all.

### Users & Roles
- **Player:** joins with a joystick or the keyboard, one device per player.
- **Designer (Steve):** can check the lobby, join and input rules with two devices before the camera and HUD work.

### Product Fit
The first slice of the series in `same-screen-multiplayer.md`. It makes several people able to play one world, which the stack reference lists as part of the game.

### User Journeys Affected
Adds **Academy: join a second player** (new), and extends **Academy: first encounter** for the lobby before play starts and for a player who arrives after the first whelp is in play.

```mermaid
flowchart LR
    lobby[Lobby: device presses join] --> cap{Fewer than four joined?}
    cap -- no --> full[Join refused, message shown]
    cap -- yes --> joined[Device has a slot]
    joined --> start{Any joined device presses start?}
    start -- yes --> spawn[Each joined device gets a whelp]
    spawn --> play[Academy]
    play -- unjoined device presses join --> cap2{Fewer than four whelps?}
    cap2 -- no --> full
    cap2 -- yes --> gate[New whelp appears at the gate]
    gate --> play
    play -- joystick unplugged --> idle[Its whelp stands still]
    idle -- same joystick plugged back in --> play
    play -- joined device presses menu --> menu[Pause menu, owned by that device]
    menu -- owner presses menu --> play
```

### Scope
**In scope:**
- A lobby screen before the Academy. Each device joins with its confirm input: the A button on a joystick, or Enter or E on the keyboard. Up to four slots.
- Starting the game: any joined device presses start (the menu input: Start on a joystick, ESC or I on the keyboard). The game starts with everyone who has joined, and each gets a whelp.
- Joining mid-game with the same confirm input, while the Academy is in play.
- Up to four whelps, counting joysticks and the keyboard together.
- Per-device input: each whelp is moved and attacked only by its own device. The mouse belongs to the keyboard device.
- One pause menu at a time. The device that opens it owns it, drives its tabs, and is the only one that closes it.
- A joystick that disconnects freezes its whelp in place until the same joystick reconnects. In the lobby, a disconnected joystick frees its slot.

**Out of scope:**
- The shared camera and the HUD strips (slice 02). Until slice 02, the camera centres on the whelps' average position, clamped to the map edge, and a whelp may be off-screen. The HUD strip shows the first whelp only.
- Per-whelp progression, loot and respawn (slice 03). Until slice 03, kill XP goes to the whelp that landed the final hit, loot goes to one shared inventory, and a whelp at 0 HP respawns at the gate with every creature reset, as in the single-player Academy.
- Two players on one keyboard.

### Requirements
- **REQ-28:** A device joins by pressing its confirm input: in the lobby, or while in the Academy. A joined device cannot join again. A joined device presses start in the lobby to begin the game, and the game starts with every device that has joined. Each joined device gets a whelp: in the lobby, on the open tile nearest the spawn point; mid-game, at the gate.
- **REQ-29:** At most four whelps are in the game, counting joysticks and the keyboard together. A join attempt when four are present is refused, and the device is told why on screen.
- **REQ-30:** Each joined whelp is moved, attacked and given menu input only by its own device. No device controls another player's whelp.
- **REQ-36:** The join input and the menu input are different, so a player can join and open the pause menu without conflict. A joined device's menu button or key opens the pause menu when it is closed, and that device owns it. Only the owner's menu button or key closes it. While it is open, the owner's tabs respond, and no other device's tabs do.
- **REQ-37:** A joystick that disconnects leaves its whelp in place, unable to move or attack. Plugging the same joystick back in resumes that whelp. Other whelps keep playing.

### Edge Cases & Constraints
- Two devices press join in the same frame: both join if the cap allows, and the cap is never exceeded.
- A new whelp spawns on an open tile near the gate that no other whelp or obstacle occupies. Two whelps may stand on the same tile only if no open tile is free.
- No whelp is pushed into an obstacle (PRD 05 applied to each whelp).
- The keyboard never disconnects, so REQ-37 applies only to joysticks.
- Nobody joined in the lobby: start does nothing.
- The lobby is the first screen. Nothing moves and no creature is in play until the game starts.
- Identity of a joystick is its browser gamepad index. The same joystick plugged back in usually takes the same index, so it resumes its whelp. Two identical joysticks plugged in a different order can swap their whelps.

### Acceptance Criteria Per Requirement
- **REQ-28:** In the lobby, press A on a joystick and Enter on the keyboard: both show as joined. Press start on either: the game begins with a whelp for each. Mid-game, press the confirm key on a device that has not joined: a new whelp appears at the gate. Press join again on that device: nothing changes.
- **REQ-29:** With four devices joined, a fifth device presses join: it is refused and the on-screen message appears.
- **REQ-30:** Each device moves only its own whelp. The keyboard's keys move only the keyboard's whelp, and the joystick moves only its own whelp.
- **REQ-36:** A joined joystick opens the pause menu: play freezes for all whelps. Its tabs respond. The keyboard's Q and R keys, and the mouse, do nothing while the joystick owns the menu. The joystick's menu button closes it. Then the keyboard's menu key opens it, and the keyboard owns it.
- **REQ-37:** Unplug a joystick mid-move: its whelp stops. Plug it back in: the whelp resumes.

### Decisions Made in the Build
- **Lobby, not claim-on-first-press.** The Academy opens to a lobby, which replaces the earlier proposal that the first device to press a button claims a starting whelp. This answers the open question in the earlier draft.
- **Start is the menu input.** It is Start on a joystick, and ESC or I on the keyboard. Joins use the confirm input, so the two never clash.
- **Mid-game join is kept**, as REQ-28 first asked.
- **Kill XP to the striker.** The whelp whose swing lands the final hit gets the XP. Slice 03 sets the real kill-credit rule.
- **Shared inventory.** Loot goes to one inventory for the party until slice 03.
- **HUD shows the first whelp.** Slice 02 replaces it.
- **Creatures chase the nearest whelp**, and an engaged creature hits the whelp it chases.
- **Respawn resets every creature.** Until slice 03, one whelp's death resets the creatures, as in the single-player Academy.

### Open Questions
- **Join and start on the SN30 Pro.** The confirm and start buttons use the standard indices on every joystick except the SN30 Pro, whose overrides cover attack, menu and the shoulders, not confirm. Confirm on the SN30 Pro that A joins and Start begins the game.
- **Kill credit, respawn timer and tuning.** Carried by slice 03.
