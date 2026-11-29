# PRD: Academy POC 08 — XP and levels

Status: completed. 2026-11-29

### Problem
Winning a fight has no reward, so the whelp never grows. The growth loop is the core of the game, and it needs to exist before loot and inventory.

### Goal
Defeating a creature grants XP. The whelp levels up at set thresholds, capped at level 3 for this slice.

### Users & Roles
- **Player:** sees the whelp grow after each win.
- **Developer:** has one XP table and one cap to tune.

### Product Fit
Growth through levels is the core progression. Level caps by stage are part of the design brief; this slice uses the first cap only.

### User Journeys Affected
Extends "XP and loot" and "Level up?" in the POC overview.

### Scope
**In scope:** a fixed XP reward per defeat; level thresholds for levels 2 and 3; level cap at 3; HUD showing the level, XP and "MAX" at the cap.
**Out of scope:** loot (PRD 09); stages beyond Whelp; levels beyond 3.

### Requirements
- **REQ-23:** A defeated creature grants a fixed amount of XP to the whelp.
- **REQ-24:** The whelp levels up when XP reaches the threshold for levels 2 and 3, and the threshold table is one constant.
- **REQ-25:** The level is capped at 3. XP earned at the cap is discarded, and the HUD shows "MAX".

### Edge Cases & Constraints
- A single reward that crosses two thresholds raises the level once per threshold, not directly to the top.
- XP at the cap does not accumulate for a later level.
- The XP bar shows full at the cap, with "MAX" in place of the level's next threshold.

### Acceptance Criteria Per Requirement
- **REQ-23:** Defeat one creature: XP rises by the fixed amount, and the HUD shows it.
- **REQ-24:** Defeat enough creatures to reach level 2, then level 3: the level increases at each threshold and the HUD shows it.
- **REQ-25:** At level 3, defeat more creatures: the level stays at 3, XP stops rising, and the HUD shows "MAX".

### Open Questions
- Thresholds and the XP reward are placeholders for playtesting.
