# PRD: Academy and Trials 10: Goals and the boss

Status: completed. 2026-12-01

### Problem
A Trial never ends. When its monsters are all down, the group walks back through the temporary exit. Only one Trial exists, and there's no boss.

### Goal
A Trial completes when its goals are met, and the group returns to the dorm rooms. Goal progress shows on screen. A second Trial with a boss ships, and the select menu marks the Trials the group has completed.

### Users & Roles
- **Players:** see what's left to do, finish a Trial, and see which ones they've done.
- **Designer (Steve):** sets a Trial's goals and boss in the table, and tunes the placeholder boss.

### Product Fit
Slice 10 of `academy-and-trials.md`. It gives a run its end. Slice 12 puts the results screen between the end and the return.

### User Journeys Affected
Changes the Trial run step of **Academy and Trials: the core loop**: the temporary exit goes, and completion returns the group.

```mermaid
stateDiagram-v2
    TrialSelect --> Countdown: a player picks a Trial
    Countdown --> Trial: countdown ends
    Trial --> Academy: every goal met
```

### Scope
**In scope:**
- A boss enemy type in the enemy table, with placeholder stats. It is drawn in its own colour so it is easy to tell apart.
- A second sample Trial with its own placeholder map, a few monsters and the boss, and goal "defeat the boss".
- Goal "defeat all monsters": met when every monster spawn and the boss, if any, is defeated.
- Goal "defeat the boss": met when the boss is defeated.
- A Trial completes when all its goals are met. The group returns at once to the dorm rooms, with its progress. Slice 12 adds the results screen in between.
- Goal progress on screen, fixed to the screen above the map: one line per goal, for example "Monsters 3 / 5" and "Boss: not defeated".
- The group's completed Trials, held in memory. The select menu marks each completed Trial. A completed Trial can be picked again any number of times, and each run starts fresh.
- The temporary exit from slice 03 is removed.

**Out of scope:**
- The timer and failure (slice 11). The results screen (slice 12). Rewards (slice 13).
- Boss behaviour beyond the existing creature behaviour (roam, engage, contact damage).

### Requirements
- **REQ-85** Two sample Trials ship. The first is the current training ground (obstacles and creatures), with "defeat all monsters". The second has a boss, with "defeat the boss".
- **REQ-87** Supported goals are "defeat all monsters" and "defeat the boss". The Trial completes when all its goals are met. Progress on each goal shows on screen.
- **REQ-97** The Trial select menu marks the Trials the group has completed. A completed Trial can be picked and run again, any number of times, and every run starts fresh.

### Edge Cases & Constraints
- **The last monster and the boss fall in the same frame:** the Trial completes once, that frame.
- **A whelp that is down when the Trial completes** returns to the Academy at full HP, as a respawn would give.
- **Loot lying on the map when the Trial completes** is lost.
- **The Bestiary** lists the boss, as it lists every enemy type.
- **Built and merged together with slice 11.** Without 11, a group that can't beat a Trial has no way out except reloading the page, so 10 doesn't merge on its own.
- **State:** goal progress and completion are plain functions over the monster states, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-85:** The select menu lists both Trials. The second loads its own map, with a boss in a different colour.
- **REQ-87:** In the training ground, "Monsters 0 / 4" shows and counts up with each defeat. At 4 / 4 the group returns to its dorm rooms. In the second Trial, defeat the boss while other monsters still stand: the Trial completes. Unit tests cover each goal type, a Trial with both goals, and a same-frame finish.
- **REQ-97:** After completing the training ground, the menu marks it. Pick it again: every monster is back, and completing it again returns the group as before.

### Open Questions
- **Boss stats and map** are placeholders for playtesting (overview open questions).
- **Boss look:** a colour per enemy type is a stop-gap. A larger sprite could come later.

### Where to start
- `src/config/enemy-types.ts:5` `EnemyType` and `:19` `ENEMY_TYPES`: add the boss, and an optional body colour.
- `src/entities/Creature.ts:12` `BODY_COLOR`: read the type's colour.
- `src/config/trials.ts` (slice 09): add the second Trial.
- `src/scenes/AcademyScene.ts:469` `settleDefeats()`: after defeats are settled, check the goals.
- `src/entities/Hud.ts`: the model for screen-fixed text drawn by the HUD camera, for the goal lines.
- `src/state/trials.ts` (slice 09): goal progress and completion. `src/state/party.ts` (slice 01) or `src/state/phase.ts` (slice 07): the completed set.
