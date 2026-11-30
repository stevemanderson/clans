# PRD: Academy and Trials 03: Academy hub map

Status: completed. 2026-11-30

### Problem
The game starts in the training ground, fighting. There's no home base for the group to start in and come back to.

### Goal
After the lobby, every whelp appears in its own dorm room in a safe Academy. From there the group can walk to the front door and, for now, through a temporary door to the training ground and back.

### Users & Roles
- **Players:** start in their own dorm room, walk the Academy, and reach the training ground through the temporary door.
- **Designer (Steve):** lays out the Academy as one config entry.

### Product Fit
Slice 03 of `academy-and-trials.md`. It adds the hub of the core loop. The bed, chest and ready area come in slices 04 to 06.

### User Journeys Affected
Replaces **Academy: first encounter** (fighting in the Academy) with the start of **Academy and Trials: the core loop**. Changes **Academy: join a second player**: joining now happens only in the lobby.

```mermaid
flowchart TD
    lobby[Lobby: devices join] --> dorms[Each whelp appears in its own dorm room]
    dorms --> hub[Academy: safe hub, no fighting]
    hub -- every whelp on the temporary door --> tg[Training ground]
    tg -- every whelp on the temporary exit --> dorms
```

### Scope
**In scope:**
- An Academy map definition (slice 02) marked safe: its size, walls, four dorm rooms and the front door. Placeholder layout.
- Dorm rooms owned by join order: player 1 has dorm 1, and so on. Each whelp appears on a tile in its own dorm room when the game starts.
- The front door: a marked opening in the Academy's outer wall. It does nothing yet. Slice 06 adds its ready area.
- A startup check: every dorm room and the front door are reachable from every dorm room.
- A temporary door in the Academy: a small marked area of a few tiles. When every joined whelp stands in it, the group moves to the training ground with its progress.
- A temporary exit in the training ground, marked the same way. When every joined whelp stands in it, the group returns to the dorm rooms.
- The mid-game join is removed. Only the lobby joins devices.

**Out of scope:**
- The bed and the chest (slices 04 and 05). The ready area (slice 06).
- Real Academy art. The rooms are drawn as walls with placeholder floor colours.

### Requirements
- **REQ-74** The Academy is a safe hub. It has no creatures and no loot drops, and the attack input does nothing there.
- **REQ-75** The Academy map (size, walls, dorm rooms, front door) is defined in one config file, in the same way as the training ground obstacles. It is checked at startup: every dorm room and the front door must be reachable from every dorm room.
- **REQ-76** The Academy has four dorm rooms. Each joined player owns one, by join order. When the game starts, each whelp appears in its own dorm room.
- **REQ-77** Players join only in the lobby. The mid-game join in the Academy (same-screen-multiplayer-01) is removed.
- **REQ-96** Until the front door starts a Trial, a temporary door in the Academy takes the whole group to the training ground, and a temporary exit in the training ground takes the group back to the dorm rooms. Progress carries both ways.

### Edge Cases & Constraints
- **The whole group moves together** (the overview's phase rule). A door fires only when every joined whelp stands on it, so nobody is left behind.
- **A whelp that is down** in the training ground can't stand on the exit. The group waits until it respawns.
- **Returning to the dorms** restores no HP. Slice 04's bed does that.
- **An unplugged joystick** leaves its whelp where it stands, so the group can't use a door until it reconnects, unless that whelp is already on the door.
- **Fewer than four players:** the unowned dorm rooms are empty and open to walk into.
- **Pause menu:** works in the Academy as it does now.

### Acceptance Criteria Per Requirement
- **REQ-74:** In the Academy, no creatures are on the map, and the attack input shows no swing or projectile.
- **REQ-75:** Move a wall in the Academy config to seal off dorm 3: the game fails at startup with an error that names the Academy and the room. Put it back: the game starts.
- **REQ-76:** Join with two devices: whelp 1 appears in dorm 1 and whelp 2 in dorm 2. With four devices, each whelp is in its own room.
- **REQ-77:** In the Academy, a device that didn't join in the lobby presses confirm: no whelp appears.
- **REQ-96:** Two whelps stand on the temporary door: the training ground loads with both whelps and their levels and bags. Fight, gain XP, and both stand on the exit: the Academy loads with both whelps in their own dorm rooms, keeping the new XP.

### Open Questions
- **Layout:** placeholder, to be redrawn by Steve (overview open question).

### Where to start
- `src/config/maps.ts`: `interface MapDef` and the `TRAINING_GROUND` entry (slice 02). Add the Academy definition alongside it, with its dorm rooms (an owner index and a rectangle or tile list each), the front door tiles, the temporary door tiles and `safe: true`. Give the training ground its temporary exit tiles.
- `src/state/maps.ts:19` `validateMap()`: add the dorm and front door reachability check here. The flood fill in `src/state/obstacles.ts:27` `validateObstacles()` is the model. Error messages name the map, as slice 02's do.
- `src/scenes/LobbyScene.ts:69`: `this.scene.start("AcademyScene", { party: ... })`. Pass `map` as the Academy definition as well.
- `src/scenes/AcademyScene.ts:151` `init({ party, map })` already takes a map, so a door restarts the scene with the same party and the other map.
- `src/scenes/AcademyScene.ts:218-221`: whelps start on their dorm rooms' tiles, not near the start tile. Delete `handleJoins` (`:302`, called at `:247`) and `joinNewWhelp` (`:316`), with `joinText` (`:141`, `:207`, `:608`, `:619`), which the lobby keeps.
- `src/state/players.ts:42` `gateSpawnTile()`: reuse it to place each whelp on a free tile in its own room.
