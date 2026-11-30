# PRD: Academy and Trials

Status: draft. 2026-11-30

### Problem
The game is one map, the training ground, where whelps fight the same respawning creatures forever. There is no home to come back to and no run with a start, a goal and an end, so the main gameplay loop doesn't exist yet.

### Goal
The group plays a repeating loop: start in the Academy, gather at the front door, agree on a Trial, fight through it to its goals, see the results, and return to the Academy stronger. The Academy is a safe hub, and all fighting happens in Trials. Trials are data, so Steve can author many without code changes.

### Users & Roles
- **Players:** one to four people, one device each, sharing one screen (same-screen multiplayer). They must agree on which Trial to play.
- **Designer (Steve):** authors Trials (map, monsters, boss, goals, rewards) as config, and playtests the loop.

### Product Fit
This turns the POC mechanics (movement, combat, XP, loot, inventory, same-screen multiplayer) into the game's core loop. Assumptions drawn from the design brief, not a product-goals document (none exists yet):
- The Academy is a school and the group's home base. It will gain more features later. This series adds only the dorm rooms and the front door.
- A Trial is a pre-configured adventure: a dungeon run with monsters, one or more goals, and possibly a boss at the end.
- Progress (XP, levels, items) carries between Trials, but only in memory. There is still no save and load.

### User Journeys Affected
Replaces **Academy: first encounter** (fighting in the Academy) with a new journey, **Academy and Trials: the core loop**. It also changes **Academy: join a second player**: joining now happens only in the lobby. Each slice's PRD carries the flowchart for the steps it changes.

```mermaid
flowchart TD
    lobby[Lobby: devices join] --> dorms[Each whelp appears in its own dorm room]
    dorms --> hub[Academy: safe hub]
    hub -- sleep in own bed --> heal[Whelp fully healed]
    heal --> hub
    hub -- use own chest --> chest[Move items between bag and chest]
    chest --> hub
    hub -- whelp enters the front door area --> ready[That whelp is ready]
    ready -- leaves the area --> hub
    ready -- every whelp ready --> select[Trial select menu]
    select -- any player cancels --> hub
    select -- any player picks a Trial --> countdown[Countdown 3, 2, 1]
    countdown -- any player cancels --> select
    countdown --> trial[Trial run]
    trial -- every goal met --> results[Results: XP, time, items]
    trial -- every whelp down at once --> failed[Trial failed]
    results -- any player confirms --> dorms
    failed -- any player confirms --> dorms
```

The group moves through these phases as a whole. Every joined whelp is always in the same phase:

```mermaid
stateDiagram-v2
    [*] --> Academy: game starts
    Academy --> TrialSelect: every whelp ready
    TrialSelect --> Academy: a player cancels
    TrialSelect --> Countdown: a player picks a Trial
    Countdown --> TrialSelect: a player cancels
    Countdown --> Trial: countdown ends
    Trial --> Results: every goal met
    Trial --> Failed: every whelp down at once
    Results --> Academy: a player confirms
    Failed --> Academy: a player confirms
```

### Scope
**In scope (the series):**
- An Academy map that is a safe hub, with no monsters, a dorm room per player and a front door.
- A bed and a chest in each dorm room. Sleeping fully heals the whelp. The chest is a per-player item grid.
- A ready area at the front door, and the Trial select menu that opens when every whelp stands in it.
- A shared Trial select menu that every joined device drives, with a cancellable 3-2-1 countdown.
- Trials defined in one config table, with two sample Trials. The current training ground becomes the first one.
- Two goal types, "defeat all monsters" and "defeat the boss".
- A Trial timer, a results screen, a failure screen, and the return to the dorm rooms.
- Replaying any Trial, completed or not, as often as the group likes. Every run starts fresh, with all its monsters and its boss.

**Out of scope (later work):**
- Other Academy features beyond the dorm rooms and the front door.
- Joining after the lobby. A group that wants more players restarts the game.
- Other goal types (reach the exit, collect items, survive a time), time limits, and leaving a Trial early.
- Unlocking Trials, Trial difficulty, and scaling monsters to the number of players.
- Save and load. Chest contents, XP and items live in memory, and reloading the page resets them.
- Real art and audio for the Academy and the Trials.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. Requirement IDs continue from the last ones used (REQ-73), so each stays unique.

| # | PRD | Adds |
|---|---|---|
| 01 | Academy hub map | The safe Academy map, a dorm room per player, the front door; whelps appear in their dorm rooms; the training ground leaves the Academy |
| 02 | Bed and chest | Sleeping in your own bed fully heals; a per-player chest page |
| 03 | Ready area and Trial select | The ready area, the shared Trial select menu and the countdown |
| 04 | Trial run | Trials from config, two sample Trials, goals, the timer, completion and failure |
| 05 | Results and return | The results and failure screens, rewards, and the return to the dorm rooms |

Between slice 01 and slice 04 the game has nowhere to fight. Until slice 04 is merged, slice 01 keeps the training ground reachable through a temporary door in the Academy, and slice 04 removes that door.

### Requirements

**Slice 01: Academy hub map**
- **REQ-74** The Academy is a safe hub. It has no creatures and no loot drops, and the attack input does nothing there.
- **REQ-75** The Academy map (size, walls, dorm rooms, front door) is defined in one config file, in the same way as the training ground obstacles. It is checked at startup: every dorm room and the front door must be reachable from every dorm room.
- **REQ-76** The Academy has four dorm rooms. Each joined player owns one, by join order. When the game starts, each whelp appears in its own dorm room.
- **REQ-77** Players join only in the lobby. The mid-game join in the Academy (same-screen-multiplayer-01) is removed.

**Slice 02: Bed and chest**
- **REQ-78** Each dorm room has a bed. A whelp that uses its own bed (the confirm input next to it) is fully healed. Another player's bed does nothing.
- **REQ-79** Each dorm room has a chest, owned by that room's player. Using it opens a chest page showing the chest grid and the whelp's bag, and items move between them. Only the owner can open it. The chest is 12 by 12 cells, set by one config value.

**Slice 03: Ready area and Trial select**
- **REQ-80** The front door has a ready area. A whelp standing in it is ready, and its HUD strip shows it. A whelp that leaves the area is no longer ready.
- **REQ-81** When every joined whelp is ready, the Trial select menu opens and the whelps stop moving. The menu lists every Trial's name and description, and marks the ones the group has completed. A completed Trial can be picked and run again, any number of times.
- **REQ-82** Every joined device drives the menu. All devices move one shared cursor, and the first device to confirm picks that Trial. A device's cancel input closes the menu, and that player's whelp is no longer ready.
- **REQ-83** After a pick, the menu shows a countdown from 3 to 1. Any device's cancel input during the countdown returns to the menu with nothing picked. When the countdown ends, the picked Trial starts with every joined whelp.

**Slice 04: Trial run**
- **REQ-84** Trials are one config table. Each Trial has a name, a description, a map (size and obstacles), a start tile, monster spawns (an enemy type and a tile each), at most one boss spawn, one or more goals, and its reward items. The table is checked at startup in the same way as the enemy types: an unknown enemy type or item, an unreachable spawn, or a "defeat the boss" goal without a boss fails with a clear error.
- **REQ-85** Two sample Trials ship. The first is the current training ground (obstacles and creatures), with "defeat all monsters". The second has a boss, with "defeat the boss".
- **REQ-86** Monsters in a Trial don't respawn.
- **REQ-87** Supported goals are "defeat all monsters" and "defeat the boss". The Trial completes when all its goals are met. Progress on each goal shows on screen.
- **REQ-88** A defeated whelp respawns at the Trial's start tile after the existing respawn delay. When every joined whelp is down at the same moment, the Trial fails.
- **REQ-89** A Trial timer runs from the end of the countdown until the Trial completes or fails. The pause menu works as it does now and freezes the timer.

**Slice 05: Results and return**
- **REQ-90** When a Trial completes, a results screen shows the total time, and the XP gained in this Trial and the reward items received for each player.
- **REQ-91** On completion, each player receives the Trial's reward items in their bag. An item that doesn't fit goes to that player's chest. Reward items are given only the first time the group completes a Trial. A repeat run gives XP from its defeats but no reward items, and its results screen shows no items.
- **REQ-92** When a Trial fails, a failure screen says so and shows the time. No reward items are given. XP earned during the Trial is kept, and the failure screen shows it for each player.
- **REQ-93** Any player's confirm dismisses the results or failure screen, and every whelp returns to its own dorm room in the Academy.

### Edge Cases & Constraints
- **A joystick unplugged in the Academy** leaves its whelp standing where it is, as now. If it stands outside the ready area, the menu can't open until it reconnects. If the joystick is unplugged while the menu or countdown is open, the menu stays open and the other devices drive it.
- **A whelp that is down when the Trial ends** returns to the Academy at full HP, as a respawn would give.
- **The chest is full** when a reward doesn't fit in the bag: the item is dropped, and the results screen says so.
- **A single player** plays the whole loop alone, and the menu opens as soon as that whelp is in the ready area.
- **State:** the group phase, the ready flags, Trial progress and the timer are plain state, not Phaser objects, so the rules stay testable (stack decision).
- **Performance:** 60 fps on a mid-range laptop with four whelps and a Trial's monsters on screen.

### Acceptance Criteria Per Requirement
Each slice's PRD states the criteria for its own requirements. The series is done when slice 05 is merged and two to four devices can play the loop from a fresh page load: from the lobby to the dorm rooms, through the front door, a Trial picked and completed, the results shown, and back to the dorm rooms, and then a second Trial played the same way.

### Open Questions
- **Layout and art:** the Academy map and the two sample Trials are placeholder layouts, to be redrawn by Steve.
- **Boss stats:** the second Trial's boss is a new enemy type in the enemy table, and its stats are placeholders for playtesting.
