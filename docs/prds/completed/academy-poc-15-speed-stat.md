# PRD: Academy POC 15 — Speed stat

Status: completed. 2026-11-29

### Problem
The whelp moves at one fixed speed, so the player's growth can change its HP, Attack and Defence but never how it gets around the training ground.

### Goal
The whelp has an upgradable Speed stat, shown on the Stats tab beside the others. Each point spent on Speed raises the whelp's movement speed.

### Users & Roles
- **Player:** spends a level-up point on Speed and moves faster.
- **Developer:** tunes the starting Speed, its per-point increase and the pixels-per-speed conversion from one config file.

### Product Fit
The design brief has the whelp growing through levels and stats (PRD 11). Speed adds a second kind of choice, between fighting power and getting around, without a new system.

### User Journeys Affected
Extends "Level up?" in the POC overview and the Stats tab (PRD 11). Changes how fast the whelp covers the "Move around the training ground" step.

```mermaid
flowchart LR
    grow{Level up?} --> points[One stat point]
    points --> stats[Stats tab]
    stats --> speed[Speed: spend a point]
    speed --> faster[Whelp moves faster from the next frame]
```

### Scope
**In scope:** a Speed stat with a starting value and a per-point increase in config/stats.ts; a fixed conversion from Speed to movement pixels per second in config; the whelp's movement read from the Speed stat; a Speed row on the Stats tab, after Defence; startup validation of Speed.
**Out of scope:** attack speed and weapon cooldowns (they stay as they are); a stat cap; speed on creatures (the bestiary is unchanged); more level-up points (the two-point total from PRD 11 stays); a Speed readout on the HUD.

### Requirements
- **REQ-49:** The whelp has a fourth stat, Speed, shown as a plain number. Its starting value and per-point increase are set in config/stats.ts. The starting value moves the whelp at the speed it moves at today.
- **REQ-50:** The whelp's movement speed in pixels per second is its Speed stat times one fixed conversion factor in config. Each spent point raises the Speed stat by the per-point increase, and the change applies from the next frame.
- **REQ-51:** The Stats tab lists Speed after Defence, with the same spending rules as REQ-34. The Weapon row moves down one row and stays last.
- **REQ-52:** Speed changes movement only. Attack timing, weapon cooldowns, projectile speed, creature speed and the diagonal rule (PRD 03) are unchanged.

### Edge Cases & Constraints
- A Speed point spent in the pause menu takes effect when play resumes. Play is frozen while the menu is open (PRD 09), so speed never changes mid-frame.
- The step per frame is still capped by the existing time-step limit (state/movement.ts), so a raised speed cannot teleport the whelp through an obstacle.
- Speed is checked at startup like the other stats (PRD 11). A missing or negative value fails at startup. A starting Speed of zero fails too, because a whelp that cannot move cannot be played.
- The conversion factor is checked at startup as well: missing, zero or negative fails at startup.
- With two points in total, the player picks among four stats. At the values below, the most Speed adds is two points, 12 pixels per second.

### Acceptance Criteria Per Requirement
- **REQ-49:** A new game shows Speed 10 on the Stats tab. A timed walk across a clear row covers the same distance as before this change. Setting the starting Speed to 0 in config and starting the game fails with a message naming config/stats.ts.
- **REQ-50:** Spend one point on Speed: the tab shows Speed 11, and a timed walk across a clear row for the same number of seconds covers about 10% more distance than before the point.
- **REQ-51:** Open the Stats tab: Speed sits after Defence. Up and down reach it. Confirm with no points does nothing. The Weapon row is still the last row and still cycles weapons.
- **REQ-52:** With Speed raised, a spit shot travels at its usual speed, the claw's cooldown is unchanged, and a diagonal walk is no faster than a straight one.

### Open Questions
- **Placeholders:** starting Speed 10, per-point increase +1 (about 10%), and a conversion of 6 pixels per second per Speed point, so the start matches today's 60 pixels per second. Tune in playtesting.

