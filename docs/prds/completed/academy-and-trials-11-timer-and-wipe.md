# PRD: Academy and Trials 11: Timer and wipe

Status: completed. 2026-12-01

### Problem
A Trial has no clock, and a group that can't win is stuck in it. Every whelp can be down at once, and the run just waits for the respawns.

### Goal
A Trial timer runs on screen from the end of the countdown, and the pause menu freezes it. When every whelp is down at the same moment, the Trial fails and the group returns to its dorm rooms.

### Users & Roles
- **Players:** see how long a run is taking, and get sent home when the whole group falls.

### Product Fit
Slice 11 of [`academy-and-trials.md`](../academy-and-trials.md). It gives the run its losing end, and is built and merged together with slice 10. Slice 12 shows the time on the results and failure screens.

### User Journeys Affected
Adds the failure path to **Academy and Trials: the core loop**.

```mermaid
stateDiagram-v2
    Countdown --> Trial: countdown ends, timer starts
    Trial --> Academy: every goal met, timer stops
    Trial --> Academy: every whelp down at once, timer stops
```

### Scope
**In scope:**
- A Trial timer that starts at zero when the countdown ends and stops when the Trial completes or fails. It shows on screen as minutes and seconds, beside the goal lines.
- The pause menu freezes the timer, as it freezes play.
- When every joined whelp is down at the same moment, the Trial fails. The group returns at once to the dorm rooms, with every whelp at full HP. Slice 12 adds the failure screen in between.
- XP and items earned during a failed run are kept.

**Out of scope:**
- The results and failure screens (slice 12). Time limits (overview: out of scope).

### Requirements
- **REQ-89** A Trial timer runs from the end of the countdown until the Trial completes or fails. The pause menu works as it does now and freezes the timer.
- **REQ-98** When every joined whelp is down at the same moment, the Trial fails.

### Edge Cases & Constraints
- **A single player** fails the Trial when their whelp is down.
- **An unplugged joystick's whelp** can still be hit and go down. It counts like any other.
- **Goals met in the same frame as a wipe:** completion wins.
- **The timer counts frame time,** so a slow frame doesn't skip seconds and a hidden tab doesn't add them. It doesn't run while the tab is hidden, since Phaser pauses the loop.
- **State:** the timer and the wipe check are plain state, testable without Phaser.

### Acceptance Criteria Per Requirement
- **REQ-89:** Start a Trial: the timer shows 0:00 and counts up. Open the pause menu for 10 seconds: the timer doesn't move. Complete the Trial: the timer stops at its final value. A unit test ticks the timer and checks it holds while paused.
- **REQ-98:** Two players: let whelp 1 go down, then whelp 2 before whelp 1 respawns. The group returns to the dorm rooms at full HP, keeping the XP it earned. Let whelp 1 go down and respawn before whelp 2 falls: the Trial goes on. A unit test covers the wipe rule and the same-frame tie with completion.

### Open Questions
- None.

### Where to start
- `src/scenes/AcademyScene.ts:233`: the pause gate, where the timer must not tick. `:469` `settleDefeats()`: where a whelp is marked down, and so where the wipe is checked.
- `src/state/respawn.ts:18`: the model for a timer ticked by the frame time.
- `src/state/phase.ts` (slice 07): the Trial phase's end, now a completion or a failure.
- The goal lines (slice 10): put the timer beside them.
