# PRD: Academy and Trials 12: Results and failure screens

Status: completed. 2026-12-01

### Problem
A Trial ends and the group is back in the dorm rooms in the same frame. Nobody sees how it went: the time, or what each player gained.

### Goal
A completed Trial shows a results screen and a failed one a failure screen, each with the time and each player's XP from the run. Any player's confirm dismisses it and returns the group to the dorm rooms.

### Users & Roles
- **Players:** see the outcome of the run together before going home.

### Product Fit
Slice 12 of `academy-and-trials.md`. It closes the loop. Slice 13 adds the reward items to the results screen.

### User Journeys Affected
Adds the results and failure steps to **Academy and Trials: the core loop**.

```mermaid
stateDiagram-v2
    Trial --> Results: every goal met
    Trial --> Failed: every whelp down at once
    Results --> Academy: a player confirms
    Failed --> Academy: a player confirms
```

### Scope
**In scope:**
- Results and Failed phases between the Trial and the Academy.
- XP gained in this Trial, counted per player from the end of the countdown. It is the total XP granted, including XP spent on level-ups.
- The results screen: the Trial's name, "Trial complete", the total time, and each player's XP gained, in their whelp's colour.
- The failure screen: the Trial's name, "Trial failed", the time, and each player's XP gained, which they keep.
- Play stops while either screen shows: the monsters and whelps hold still.
- Any joined device's confirm dismisses the screen. Every whelp returns to its own dorm room, at full HP if it was down.

**Out of scope:**
- Reward items, and the items line on the results screen (slice 13).

### Requirements
- **REQ-90** When a Trial completes, a results screen shows the total time, and the XP gained in this Trial for each player. Slice 13 adds the reward items received.
- **REQ-92** When a Trial fails, a failure screen says so and shows the time. No reward items are given. XP earned during the Trial is kept, and the failure screen shows it for each player.
- **REQ-93** Any player's confirm dismisses the results or failure screen, and every whelp returns to its own dorm room in the Academy.

### Edge Cases & Constraints
- **A confirm held from the fight** must not dismiss the screen at once. The screen takes a confirm pressed after it opens.
- **A player who gained no XP** shows 0.
- **The pause menu** can't open while a screen shows.
- **A joystick unplugged on the screen:** the other devices can still dismiss it.
- **State:** the per-player XP count is plain state, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-90:** Two players complete the training ground. Player 1 has defeated three monsters and player 2 one: the results screen shows the time and each player's XP in their colour, matching the defeats.
- **REQ-92:** Fail a Trial: the failure screen shows "Trial failed", the time and each player's XP. In the Academy, the pause menu's Stats tab shows that XP was kept.
- **REQ-93:** On either screen, player 2 presses confirm: every whelp is back in its own dorm room. A unit test covers counting XP across a level-up.

### Open Questions
- **Screen look:** a placeholder panel in the pause menu's style.

### Where to start
- `src/entities/PauseMenu.ts`: the model for a screen-space panel. A new `src/entities/ResultsScreen.ts` follows it.
- `src/state/xp.ts:32` `grantXp()`: count the XP granted here, or at its call in `src/scenes/AcademyScene.ts:485`.
- `src/state/phase.ts` (slice 07): add Results and Failed.
- The completion and wipe from slices 10 and 11: they now enter Results or Failed instead of returning at once.
