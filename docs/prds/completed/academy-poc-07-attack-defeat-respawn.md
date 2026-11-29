# PRD: Academy POC 07 — Attack, defeat and respawn

Status: completed. 2026-11-29

### Problem
The creature can hurt the whelp, but the whelp can't fight back. There is no way to win an encounter or to lose one.

### Goal
The player attacks with one button. The creature can be defeated, and a defeated whelp respawns at the Academy gate.

### Users & Roles
- **Player:** fights back, wins encounters, and recovers after losing one.
- **Developer:** has one combat rule set (attack, cooldown, HP, defeat) to extend later.

### Product Fit
Completes the first battle loop: fight, win or fall, return to explore.

### User Journeys Affected
Extends "Attack until it falls" and "Back to the Academy gate" in the POC overview.

### Scope
**In scope:** the attack action (one button); attack range and cooldown; creature HP and defeat (removed from the map); whelp defeat at 0 HP; respawn at the Academy gate with full HP; creature reset to full HP and roaming.
**Out of scope:** XP (PRD 08); loot (PRD 09).

### Requirements
- **REQ-20:** The attack action damages the creature when the whelp is in range, and has a cooldown so holding the button doesn't fire every frame.
- **REQ-21:** The creature has HP. At 0 it is defeated and removed from the map.
- **REQ-22:** When the whelp's HP reaches 0, the whelp respawns at the Academy gate with full HP, and the creature resets to full HP and roams again.

### Edge Cases & Constraints
- Whelp and creature reach 0 HP in the same moment: the whelp counts as defeated, and the creature is not counted as defeated, so the outcome is deterministic.
- Attack pressed with the menu open does nothing (the menu lands in PRD 09).
- Attack pressed while cooling down is ignored, not queued.
- Respawn lands on a free cell, never on an obstacle.

### Acceptance Criteria Per Requirement
- **REQ-20:** In range, press attack: creature HP drops by the attack value. Hold attack: damage arrives at the cooldown rate.
- **REQ-21:** Reduce the creature to 0 HP: it disappears from the map.
- **REQ-22:** Let the creature reduce the whelp to 0 HP: the whelp reappears at the gate at full HP, and the creature is back at full HP and roaming.

### Open Questions
- Attack value, creature HP and cooldowns are placeholders for playtesting.
