# PRD: Same-screen multiplayer

Status: draft. 2026-11-29

### Problem
The Academy is built for one player with one whelp. The design calls for same-screen multiplayer, and the POC overview lists it as a later slice, but nothing lets a second player join the game with a second controller or the keyboard.

### Goal
Up to four players, each on their own device (a joystick or the keyboard), play the Academy together on one shared screen. A player joins by pressing the join key or button on a device that has not joined yet, and gets their own whelp. Each whelp grows, fights and carries items separately from the others.

### Users & Roles
- **Player:** one person per device, sitting together at one screen.
- **Designer (Steve) and playtesters:** need to judge whether shared-screen play is fun and readable with two to four whelps.

### Product Fit
The stack reference describes the game as a "top-down, pixel-art RPG with same-screen multiplayer". This PRD is that feature. Assumptions drawn from the design brief, not from a product-goals document (none exists yet):
- Players share one screen and one world, not split screens.
- Each player's whelp has its own growth, so joining a friend does not dilute anyone's progress.
- The Academy remains the only territory. Multiplayer does not add clans, a coliseum or online play.

### User Journeys Affected
Adds a new journey, **Academy: join a second player**, and extends **Academy: first encounter** (PRD overview) for players who arrive after the first whelp is already in play.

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
**In scope:**
- Up to four whelps on one shared screen, one per joined device. A device is a joystick or the keyboard.
- Joining mid-game by pressing the join key or button on a device that has not joined.
- Per-whelp input: each whelp is moved and fought only by its own device.
- One shared camera that keeps every living whelp on screen.
- Per-whelp HP, level, XP, stat points, inventory and loot.
- Creatures shared by all whelps. Any whelp can attack any creature.
- Per-whelp defeat and respawn. The game never ends because one whelp falls.
- A HUD strip per joined whelp.
- A joystick that disconnects leaves its whelp standing in place until the same joystick reconnects.

**Out of scope (later slices):**
- Two players on one keyboard. The keyboard is one device and joins as one player.
- Split-screen (each player with their own camera).
- Online or networked play.
- Shared inventory, shared XP or a party pool.
- Players leaving for good mid-game, and a rejoin with a new whelp.
- Per-player pause menus. One pause freezes the whole world.
- Creature AI changes for group play beyond "nearest whelp".
- Any territory other than the Academy.

### Requirements
- **REQ-28:** A device that has not joined joins by pressing its join input while in the Academy: the confirm button on a joystick, or the confirm key on the keyboard. It gets a new whelp at the gate. A device that has joined cannot join again.
- **REQ-29:** At most four whelps are in the game, counting joysticks and the keyboard together. A join attempt when four are present is refused, and the device is told why on screen.
- **REQ-30:** Each joined whelp is moved, attacked and given menu input only by its own device. No device controls another player's whelp.
- **REQ-31:** All whelps share one camera. It keeps every living whelp in view, and it zooms out as they spread apart, down to a minimum zoom that is still playable.
- **REQ-32:** Each whelp has its own HP, level, XP, stat points, inventory and loot. A defeat grants XP and loot only to the whelp that landed the killing blow.
- **REQ-33:** Creatures are shared. Any whelp can attack any creature in range. A creature moves toward and hits the nearest whelp.
- **REQ-34:** Each joined whelp has its own status strip on the HUD, showing its device slot number, HP, level and XP.
- **REQ-35:** A defeated whelp respawns at the gate on its own timer. The other whelps keep playing, and the game does not end.
- **REQ-36:** The join input and the menu input are different, so a player can join and open the pause menu without conflict. Any joined device's menu button or key opens the pause menu for everyone. The device that opened it drives its tabs.
- **REQ-37:** A joystick that disconnects leaves its whelp in place, unable to move or attack, marked on the HUD. Plugging the same joystick back in resumes that whelp. Other whelps keep playing.

### Edge Cases & Constraints
- Two devices press join in the same frame: both join if the cap allows, and the cap is never exceeded.
- A new whelp spawns on an open tile near the gate that no other whelp or obstacle occupies. Two whelps may stand on the same tile only if no open tile is free.
- No whelp is ever pushed into an obstacle, which is the PRD 05 rule applied to each whelp.
- Zoom changes never make the map or the HUD unreadable. The HUD strip stays at zoom 1 and fixed to the screen (stack decision).
- Per-whelp state lives in plain state, not in Phaser objects, so the rules stay testable (stack decision).
- Performance: 60 fps on a mid-range laptop with four whelps and the creatures on screen.
- A single joystick or a single keyboard must each be able to play the whole loop.

### Acceptance Criteria Per Requirement
- **REQ-28:** Connect a joystick, press its confirm button: a whelp appears at the gate. Press the confirm key on the keyboard: a second whelp appears. Press join again on either device: nothing changes.
- **REQ-29:** With four whelps in, a fifth device presses join: it is refused and the on-screen message appears.
- **REQ-30:** Each device moves only its own whelp. With the keyboard joined, its keys move only the keyboard's whelp, and the joysticks move none of its keys' whelps.
- **REQ-31:** Walk two whelps to opposite ends of the map: both stay visible, and the camera zooms out to fit them.
- **REQ-32:** Defeat a creature with whelp A: A gains XP and loot, B's XP and inventory do not change.
- **REQ-33:** Two whelps attack the same creature: both can damage it. A creature near one whelp moves toward that whelp.
- **REQ-34:** With two whelps joined, two HUD strips show, each with its slot number and its own numbers.
- **REQ-35:** Defeat whelp A: it respawns at the gate after the timer, while B keeps moving and fighting.
- **REQ-36:** Open the pause menu from a joined joystick or the keyboard: play freezes for all whelps. The menu's tabs respond only to the device that opened it.
- **REQ-37:** Unplug joystick B mid-move: whelp B stops and is marked on the HUD, and the others keep moving. Plug B back in: whelp B resumes.

### Open Questions
- **Who starts the game.** Proposed: the Academy opens with one whelp, driven by the keyboard or by the first joystick that presses a button. Confirm this, since it sets how the first join works.
- **Join input on joysticks.** Proposed: the confirm button (A / bottom face button), since menu is Start. The keyboard joins with the confirm key (Enter or E), which is the existing confirm binding. Confirm the joystick choice on the SN30 Pro, whose button indices differ (PRD 03 overrides).
- **Zoom floor.** Minimum zoom with four whelps spread across the map is not yet set. The whole-number zoom rule from the stack reference may not fit a shared camera that must zoom out to fit four whelps. Needs a playtest.
- **Kill credit.** Proposed: the whelp that lands the killing blow gets the XP and loot. The alternative (everyone who hit it) is not chosen here.
- **Respawn timer.** Length is a placeholder for playtesting.
- **Stats and tuning:** HP, damage, XP and creature counts with four whelps are placeholders for playtesting.
- **Build slices.** This may be too large for one build. Likely split: (1) per-device input and join, (2) shared camera and HUD strips, (3) per-whelp progression and respawn. Decide before a build is enqueued.
