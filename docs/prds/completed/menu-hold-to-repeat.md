# PRD: Menu hold to repeat

Status: completed. 2026-12-01

### Problem
In the chest, the bag and the shop, a direction press moves the cursor one cell. Crossing a 12 by 12 chest grid takes a press per cell, so a player taps a direction many times to get anywhere.

### Goal
Holding a direction in a menu keeps moving the cursor, like a key held in a text box: one step at once, a short pause, then a steady run of steps until it is released.

### Users & Roles
- **Every player** using a menu with a keyboard, a pad stick or D-pad, or the touch move stick.

### Product Fit
Menus are driven only by presses ([Pause menu](academy-poc-10-menu-tabs.md), [Standard controls](controls-standard.md)). A repeat is one more way a press is produced, so no page changes: it comes from the input layer, and every menu page that steps on a direction gets it.

### User Journeys Affected
Every menu step on a direction: the bag, equipment, chest and shop grids, list pages and the Trial select list. The lobby's clan choice does not repeat, because it wraps. Play is unchanged.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Pressed: direction goes down (one step now)
    Pressed --> Repeating: held past the delay
    Repeating --> Repeating: a step every interval
    Pressed --> Idle: released
    Repeating --> Idle: released
```

### Scope
**In scope**
- A repeat for up, down, left and right presses, from the input layer, on the keyboard, a pad and the touch move stick.
- The delay and the interval as two config values.

**Out of scope**
- Repeating confirm, cancel, tab, menu or attack. Those stay one press per press.
- Page-specific speeds, and acceleration the longer a direction is held.
- Any change to movement in play.

### Requirements
- **REQ-1 Hold repeats.** A direction held in a menu gives one step on the frame it goes down, no more until `MENU_REPEAT_DELAY_SEC` (0.35 s) has passed, then one step every `MENU_REPEAT_INTERVAL_SEC` (0.09 s) while it stays held.
- **REQ-2 Release stops it.** Letting go stops the repeats that frame. A new press starts again with a step and the delay.
- **REQ-3 Per device and per direction.** Each device and each direction counts its own hold. A second device never repeats or stops another's, and two directions held together each repeat on their own timer.
- **REQ-4 Only directions.** Confirm, cancel, tab, menu and attack are one step per press, as now.
- **REQ-5 Stops at the edge, never past it.** A repeated step into the end of a row or grid does nothing, as a press does, and a repeat never wraps a list that does not wrap.
- **REQ-6 No effect in play.** Movement and the attack read what they read now. Only menu presses repeat.
- **REQ-7 Pure and configurable.** The repeat count is a pure function of how long the direction has been held and the frame time, with the delay and interval as arguments, so it can be tested without a screen.

### Edge Cases & Constraints
- **A long frame:** a hitch longer than the interval gives one step, not several, so the cursor never jumps.
- **A direction already held when the menu opens, or when a scene starts:** it is not a press, so it never repeats until it is let go and pressed again.
- **Touch stick near the dead zone:** a stick that flickers across the dead zone restarts the delay each time it falls back inside.
- **The lobby's clan choice:** it wraps, so a repeat would cycle through every clan about eleven times a second. It keeps one step per press. Lists that stop at their ends repeat.
- **Not verified here:** how the delay and interval feel by hand.

### Acceptance Criteria Per Requirement
- **REQ-1:** A pure test: held from 0, steps at 0 s, 0.35 s, 0.44 s and 0.53 s, and none in between.
- **REQ-2:** A pure test: released at 0.4 s gives no more steps, and a press at 0.5 s steps at once.
- **REQ-3:** A test with two devices and two directions with different start times.
- **REQ-4:** The existing menu tests pass, and a test that a held confirm gives one step.
- **REQ-5:** A chest-grid test: a repeated step into the edge leaves the cursor in place.
- **REQ-6:** The existing movement tests pass unchanged.
- **REQ-7:** The repeat function is tested with plain numbers and no Phaser import.

### Open Questions
- **Delay and interval:** 0.35 s and 0.09 s are first guesses, about 11 cells a second. A play test may want a faster run in the 12 by 12 chest.
- **Repeat on other wrapping lists:** none exist now besides the clan choice. A future one should opt out the same way.
