# PRD: Academy and Trials

Status: partial: REQ-74..90, REQ-92..98 built, REQ-91 not started. 2026-12-01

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
Each slice is built, verified and merged before the next starts, and each ends with a working build. Requirement IDs continue from the last ones used (REQ-73), so each stays unique. REQ-74 to REQ-93 came with the first five-slice plan. REQ-94 to REQ-98 were added when it was split into thirteen slices, so the IDs aren't in slice order.

| # | PRD | Adds |
|---|---|---|
| 01 | [Party outlives the scene](completed/academy-and-trials-01-party-state.md) | Each whelp's XP, stats and bag are held outside the scene, so they survive a change of map. Nothing changes on screen — completed |
| 02 | [Maps as data](completed/academy-and-trials-02-maps-as-data.md) | One scene loads a map definition (size, obstacles, start tile, creature spawns, safe or not). The training ground becomes one such map — completed |
| 03 | [Academy hub map](completed/academy-and-trials-03-academy-hub-map.md) | The safe Academy map with four dorm rooms and the front door. Whelps start in their own dorm rooms. Temporary doors to the training ground and back. No mid-game join — completed |
| 04 | [Bed](completed/academy-and-trials-04-bed.md) | The use action next to a fixture. Your own bed fully heals — completed |
| 05 | [Chest](completed/academy-and-trials-05-chest.md) | A per-player chest page, with items moving between the chest and the bag — completed |
| 06 | [Ready area](completed/academy-and-trials-06-ready-area.md) | The ready area at the front door, and the ready mark on the HUD strip — completed |
| 07 | [Trial select menu](academy-and-trials-07-trial-select.md) | The group phase, the shared Trial select menu and its cancel. A pick starts the training ground at once |
| 08 | [Countdown](completed/academy-and-trials-08-countdown.md) | The 3-2-1 countdown between the pick and the Trial, with cancel — completed |
| 09 | [Trials from config](academy-and-trials-09-trials-config.md) | The Trial table and its startup checks. Monsters don't respawn, and whelps respawn at the start tile |
| 10 | [Goals and the boss](completed/academy-and-trials-10-goals-and-boss.md) | The boss, the second sample Trial, both goal types with progress on screen, completion and the completed mark — completed |
| 11 | [Timer and wipe](completed/academy-and-trials-11-timer-and-wipe.md) | The Trial timer, and failure when every whelp is down at once — completed |
| 12 | [Results and failure screens](completed/academy-and-trials-12-results-screens.md) | The results and failure screens, with the time and each player's XP, and confirm to return — completed |
| 13 | [Reward items](academy-and-trials-13-reward-items.md) | Reward items on the first completion, overflow to the chest, and the items on the results screen |

Between slice 03 and slice 07 the front door leads nowhere. Slice 03 adds a temporary door in the Academy to the training ground, and a temporary exit back to the dorm rooms. Slice 07 removes the Academy door, once the front door starts a Trial. Slice 10 removes the exit, once a completed Trial returns the group on its own. Slices 10 and 11 are built and merged together, so there is never a build where a group can't leave a Trial it can't win.

### Requirements

**Slice 01: Party outlives the scene**
- **REQ-94** Each joined player's whelp progress (level, XP, stats, stat points, bag and equipment) and device are held in one party record, outside any scene. Starting a scene again with the same party keeps all of it.

**Slice 02: Maps as data**
- **REQ-95** The scene that runs the world loads a map definition when it starts: size, obstacles, start tile, creature spawns, and whether it is safe. The map size, bounds, camera and checks all come from that definition. The training ground is one such definition and plays as it does now.

**Slice 03: Academy hub map**
- **REQ-74** The Academy is a safe hub. It has no creatures and no loot drops, and the attack input does nothing there.
- **REQ-75** The Academy map (size, walls, dorm rooms, front door) is defined in one config file, in the same way as the training ground obstacles. It is checked at startup: every dorm room and the front door must be reachable from every dorm room.
- **REQ-76** The Academy has four dorm rooms. Each joined player owns one, by join order. When the game starts, each whelp appears in its own dorm room.
- **REQ-77** Players join only in the lobby. The mid-game join in the Academy (same-screen-multiplayer-01) is removed.
- **REQ-96** Until the front door starts a Trial, a temporary door in the Academy takes the whole group to the training ground, and a temporary exit in the training ground takes the group back to the dorm rooms. Progress carries both ways.

**Slice 04: Bed**
- **REQ-78** Each dorm room has a bed. A whelp that uses its own bed (the confirm input next to it) is fully healed. Another player's bed does nothing.

**Slice 05: Chest**
- **REQ-79** Each dorm room has a chest, owned by that room's player. Using it opens a chest page showing the chest grid and the whelp's bag, and items move between them. Only the owner can open it. The chest is 12 by 12 cells, set by one config value.

**Slice 06: Ready area**
- **REQ-80** The front door has a ready area. A whelp standing in it is ready, and its HUD strip shows it. A whelp that leaves the area is no longer ready.

**Slice 07: Trial select menu**
- **REQ-81** When every joined whelp is ready, the Trial select menu opens and the whelps stop moving. The menu lists every Trial's name and description.
- **REQ-82** Every joined device drives the menu. All devices move one shared cursor, and the first device to confirm picks that Trial. A device's cancel input closes the menu, and that player's whelp is no longer ready.

**Slice 08: Countdown**
- **REQ-83** After a pick, the menu shows a countdown from 3 to 1. Any device's cancel input during the countdown returns to the menu with nothing picked. When the countdown ends, the picked Trial starts with every joined whelp.

**Slice 09: Trials from config**
- **REQ-84** Trials are one config table. Each Trial has a name, a description, a map (size and obstacles), a start tile, monster spawns (an enemy type and a tile each), at most one boss spawn, one or more goals, and its reward items. The table is checked at startup in the same way as the enemy types: an unknown enemy type or item, an unreachable spawn, or a "defeat the boss" goal without a boss fails with a clear error.
- **REQ-86** Monsters in a Trial don't respawn.
- **REQ-88** A defeated whelp respawns at the Trial's start tile after the existing respawn delay.

**Slice 10: Goals and the boss**
- **REQ-85** Two sample Trials ship. The first is the current training ground (obstacles and creatures), with "defeat all monsters". The second has a boss, with "defeat the boss".
- **REQ-87** Supported goals are "defeat all monsters" and "defeat the boss". The Trial completes when all its goals are met. Progress on each goal shows on screen.
- **REQ-97** The Trial select menu marks the Trials the group has completed. A completed Trial can be picked and run again, any number of times, and every run starts fresh.

**Slice 11: Timer and wipe**
- **REQ-89** A Trial timer runs from the end of the countdown until the Trial completes or fails. The pause menu works as it does now and freezes the timer.
- **REQ-98** When every joined whelp is down at the same moment, the Trial fails.

**Slice 12: Results and failure screens**
- **REQ-90** When a Trial completes, a results screen shows the total time, and the XP gained in this Trial for each player. Slice 13 adds the reward items received.
- **REQ-92** When a Trial fails, a failure screen says so and shows the time. No reward items are given. XP earned during the Trial is kept, and the failure screen shows it for each player.
- **REQ-93** Any player's confirm dismisses the results or failure screen, and every whelp returns to its own dorm room in the Academy.

**Slice 13: Reward items**
- **REQ-91** On completion, each player receives the Trial's reward items in their bag. An item that doesn't fit goes to that player's chest. Reward items are given only the first time the group completes a Trial. A repeat run gives XP from its defeats but no reward items, and its results screen shows no items. The results screen lists each player's reward items.

### Edge Cases & Constraints
- **A joystick unplugged in the Academy** leaves its whelp standing where it is, as now. If it stands outside the ready area, the menu can't open until it reconnects. If the joystick is unplugged while the menu or countdown is open, the menu stays open and the other devices drive it.
- **A whelp that is down when the Trial ends** returns to the Academy at full HP, as a respawn would give.
- **The chest is full** when a reward doesn't fit in the bag: the item is dropped, and the results screen says so.
- **A single player** plays the whole loop alone, and the menu opens as soon as that whelp is in the ready area.
- **State:** the group phase, the ready flags, Trial progress and the timer are plain state, not Phaser objects, so the rules stay testable (stack decision).
- **Performance:** 60 fps on a mid-range laptop with four whelps and a Trial's monsters on screen.

### Acceptance Criteria Per Requirement
Each slice's PRD states the criteria for its own requirements. The series is done when slice 13 is merged and two to four devices can play the loop from a fresh page load: from the lobby to the dorm rooms, through the front door, a Trial picked and completed, the results shown, and back to the dorm rooms, and then a second Trial played the same way.

### Open Questions
- **Layout and art:** the Academy map and the two sample Trials are placeholder layouts, to be redrawn by Steve.
- **Boss stats:** the second Trial's boss is a new enemy type in the enemy table, and its stats are placeholders for playtesting.
