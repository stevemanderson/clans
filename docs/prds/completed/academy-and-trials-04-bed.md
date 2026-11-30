# PRD: Academy and Trials 04: Bed

Status: completed. 2026-11-30

### Problem
A whelp that comes back from the training ground hurt stays hurt. The Academy has nowhere to recover, and nothing in the world responds to a button press.

### Goal
Each dorm room has a bed. A whelp that uses its own bed is fully healed. This also adds the use action, the confirm input next to a fixture, which the chest (slice 05) reuses.

### Users & Roles
- **Players:** heal their whelp in their own bed between runs.

### Product Fit
Slice 04 of `academy-and-trials.md`. It is the first thing to do in the hub.

### User Journeys Affected
Adds the bed step to **Academy and Trials: the core loop**.

```mermaid
flowchart LR
    hub[Academy] -- confirm next to own bed --> heal[Whelp fully healed]
    heal --> hub
    hub -- confirm next to another player's bed --> hub
```

### Scope
**In scope:**
- A bed in each dorm room, placed in the Academy config. It blocks movement like an obstacle and is drawn as a placeholder.
- The use action: a whelp's confirm input, while the whelp stands next to a fixture (on any of the eight tiles around it), uses that fixture.
- Using your own bed restores full HP, with a short "Rested" text over the whelp as feedback.
- Using another player's bed, or an unowned room's bed, does nothing.

**Out of scope:**
- The chest (slice 05). Any sleep animation or time passing.

### Requirements
- **REQ-78** Each dorm room has a bed. A whelp that uses its own bed (the confirm input next to it) is fully healed. Another player's bed does nothing.

### Edge Cases & Constraints
- **Next to two fixtures at once** (a bed and, later, a chest): the use goes to the nearest one. A tie goes to the first fixture in config order.
- **Already at full HP:** the bed still shows "Rested", and HP stays full.
- **The pause menu is open:** confirm goes to the menu, not the bed.
- **The startup check:** each bed is inside its own dorm room, and the tiles next to it are reachable.
- **State:** the "next to a fixture" and "whose fixture" rules are plain functions, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-78:** Take damage in the training ground, return to the Academy, stand next to your own bed and press confirm: HP is full and "Rested" shows. Stand next to another player's bed and press confirm: HP doesn't change. A unit test covers the adjacency and ownership rules, including a diagonal neighbour and the tie rule.

### Open Questions
- **Sleeping feedback:** "Rested" is a placeholder for a real sleep effect.

### Where to start
- `src/config/academy.ts:10` `interface DormRoom` and `:73` `ACADEMY_DORMS` (slice 03): add a bed to each dorm room. The `ACADEMY` entry in `src/config/maps.ts:67` reads them.
- `src/state/maps.ts:25`: the per-dorm checks in `validateMap()`. Add the bed checks (inside its own room, tiles next to it reachable) here, naming the map and the dorm as the spawn check does.
- `src/config/training-ground.ts:4` `ObstacleKind` and `src/entities/Obstacles.ts`: the model for a blocking tile drawn by kind. Add `bed`.
- `src/state/whelpStats.ts:102` `restoreFullHp()`: the heal.
- `src/scenes/AcademyScene.ts:318` `movePlayers()`: read each device's `confirm` press here, as `swing()` reads `attack`.
- New `src/state/fixtures.ts` for the adjacency and ownership rules, with `tests/fixtures.test.ts`.
