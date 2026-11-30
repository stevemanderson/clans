# PRD: Academy and Trials 08: Countdown

Status: completed. 2026-11-30

### Problem
One player's confirm starts a Trial at once. The others get no warning and no chance to say "not that one".

### Goal
A pick starts a 3-2-1 countdown on the menu. Any player can cancel it and return to the menu. When it ends, the Trial starts.

### Users & Roles
- **Players:** see what was picked and have a moment to back out.

### Product Fit
Slice 08 of `academy-and-trials.md`. It completes the group's agreement step. Slice 11's Trial timer starts when the countdown ends.

### User Journeys Affected
Adds the countdown to **Academy and Trials: the core loop**:

```mermaid
stateDiagram-v2
    TrialSelect --> Countdown: a player picks a Trial
    Countdown --> TrialSelect: a player cancels
    Countdown --> Trial: countdown ends
```

### Scope
**In scope:**
- A Countdown phase between Trial select and Trial.
- After a pick, the menu shows the picked Trial's name and a large 3, 2, 1, one second each.
- Any joined device's cancel during the countdown returns to the menu with nothing picked. The cursor stays on the Trial that was picked.
- When the countdown ends, the picked Trial starts with every joined whelp.

**Out of scope:**
- Sound. A countdown setting other than three seconds.

### Requirements
- **REQ-83** After a pick, the menu shows a countdown from 3 to 1. Any device's cancel input during the countdown returns to the menu with nothing picked. When the countdown ends, the picked Trial starts with every joined whelp.

### Edge Cases & Constraints
- **Cancel in the countdown returns to the menu**, not the Academy. Nobody's ready flag changes. A second cancel, from the menu, returns to the Academy as in slice 07.
- **Confirm during the countdown** does nothing.
- **A joystick unplugged during the countdown:** the countdown carries on, and the Trial starts with every joined whelp, including the unplugged one's.
- **The countdown's length** is one config value (3 seconds).
- **State:** the countdown is plain state ticked by the frame time, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-83:** Pick the training ground: 3, 2 and 1 show, then the training ground loads with every whelp. Pick again and press cancel on another device during the 2: the menu shows again with the cursor on the training ground, and nothing starts. A unit test ticks the countdown through its three steps and the end, and covers cancel.

### Open Questions
- None.

### Where to start
- `src/state/phase.ts` (slice 07): add the Countdown phase.
- `src/entities/TrialSelect.ts` (slice 07): draw the countdown over the list.
- `src/state/respawn.ts:18` `tickRespawn()`: the model for a timer ticked by the frame time.
