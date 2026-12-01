# PRD: Academy and Trials 13: Reward items

Status: completed. 2026-12-01

### Problem
Completing a Trial gives only the XP from its fights. The Trial table lists reward items, but nobody receives them.

### Goal
The first time the group completes a Trial, each player receives its reward items, and the results screen lists them. A repeat run gives no items.

### Users & Roles
- **Players:** get something for finishing a Trial the first time, and see it on the results screen.
- **Designer (Steve):** sets each Trial's rewards in the table.

### Product Fit
The last slice of `academy-and-trials.md`. With it merged, the series is done.

### User Journeys Affected
Adds rewards to the results step of **Academy and Trials: the core loop**.

```mermaid
flowchart TD
    done[Trial complete] --> first{First completion for the group?}
    first -- no --> none[No items, none listed]
    first -- yes --> each[Each player: each reward item]
    each --> bag{Fits in the bag?}
    bag -- yes --> inbag[Into the bag]
    bag -- no --> chest{Fits in the chest?}
    chest -- yes --> inchest[Into the chest]
    chest -- no --> dropped[Dropped, and the screen says so]
```

### Scope
**In scope:**
- Reward items for both sample Trials in the Trial table. Placeholder choices, from the existing items.
- On the first completion only, each player receives every reward item: into the bag, else into their chest (slice 05), else dropped.
- The results screen lists each player's items and where each went: bag, chest or dropped.
- A repeat completion, and any failure, gives no items, and the results screen shows no items line.

**Out of scope:**
- New items. Rewards that differ per player.

### Requirements
- **REQ-91** On completion, each player receives the Trial's reward items in their bag. An item that doesn't fit goes to that player's chest. Reward items are given only the first time the group completes a Trial. A repeat run gives XP from its defeats but no reward items, and its results screen shows no items. The results screen lists each player's reward items.

### Edge Cases & Constraints
- **"First time" belongs to the group,** using slice 10's completed set, not each player.
- **A stack of rewards that partly fits** puts what fits in the bag, then the rest in the chest, then drops what's left. The screen lists each part.
- **Both bag and chest full** (overview edge case): the item is dropped, and the results screen says so.
- **State:** the giving rule is a plain function over the party, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-91:** Complete the training ground for the first time: each player's bag holds the reward items, and the results screen lists them. Complete it again: no items are given, and no items line shows. Fill a player's bag and complete the second Trial: that player's rewards land in their chest, and the screen says "chest". Unit tests cover bag, chest, dropped, a partial fit and a repeat run.

### Open Questions
- **Which items each sample Trial gives** is a placeholder for playtesting.

### Where to start
- `src/config/trials.ts` (slice 09): fill in each Trial's rewards.
- `src/state/inventory.ts:45` `addItem()`: returns what didn't fit. Use it for the bag, then the chest.
- `src/state/party.ts` (slices 01 and 05): each member's bag and chest.
- `src/entities/ResultsScreen.ts` (slice 12): add the items lines.
