# PRD: No level cap

Status: completed. 2026-12-01

### Problem
A whelp stops levelling at level 3. After that XP is thrown away, the XP bar reads full with "MAX", and no more stat points come. The cap came from the first XP slice ([Academy POC 08](academy-poc-08-xp-levels.md)) as a placeholder, and play has outgrown it.

### Goal
A whelp keeps levelling for as long as it keeps earning XP, and each level still grants one stat point.

### Users & Roles
- **Every player.**

### Product Fit
Levels are the reward loop between Trials. A cap ends it early. The XP table stays config, so tuning does not need a code change.

### User Journeys Affected
Play, the HUD's XP line and the Trial results screen. Nothing else changes.

### Scope
**In scope**
- Remove the highest level (`WHELP_MAX_LEVEL`).
- A level past the last one listed in `LEVEL_XP_THRESHOLDS` needs a fixed step more XP than the level before it (`XP_PER_LEVEL_BEYOND_TABLE`, 30).
- The HUD always shows the next threshold, never "MAX".

**Out of scope**
- Re-tuning the XP table or the reward per defeat.
- Stats growing with level beyond the one point per level already given.
- A different curve. The fixed step is a placeholder.

### Requirements
- **REQ-1 No cap.** No level is the last. XP is never discarded and a level-up is never refused.
- **REQ-2 Levels past the table.** A level the table does not list needs the last listed level's XP plus `XP_PER_LEVEL_BEYOND_TABLE` for each level further.
- **REQ-3 Points.** Each level reached grants one stat point, including past the table. A reward crossing several levels grants one per level.
- **REQ-4 HUD.** The XP line and bar always show progress to the next level, with no "MAX" state, in both the full and the compact text.
- **REQ-5 Run XP.** The Trial results screen counts every reward gained, including at high levels.
- **REQ-6 Table check.** The startup check still fails on a gap or an unordered threshold in the listed levels, and no longer asks for a level beyond the last listed.

### Edge Cases & Constraints
- **Very large rewards:** the level-up loop runs once per level, so a reward worth many levels grants every one in order.
- **Existing saves:** whelps are not saved between visits, so there is nothing to migrate.
- **Balance:** unlimited levels with a flat step make later levels cheap relative to earlier ones. Tune the table in play.

### Acceptance Criteria Per Requirement
- **REQ-1:** A test that a whelp at level 3 gains XP and levels.
- **REQ-2:** Tests for `xpForLevel` at levels 4 and 10.
- **REQ-3:** Tests that points equal levels gained past the table, and that a big reward grants one per level.
- **REQ-4:** HUD tests: the line past the table shows the next threshold and no "MAX".
- **REQ-5:** A run-XP test past the table.
- **REQ-6:** Table tests: the real table passes, a gap fails, an unordered table fails.

### Open Questions
- **Curve:** a flat 30 is a placeholder. A growing step may suit better once players reach high levels.
