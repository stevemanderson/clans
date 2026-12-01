# No level cap — 2026-12-01
**What was built:** A whelp keeps levelling for as long as it earns XP. `WHELP_MAX_LEVEL` is gone, XP is never discarded, each level still grants one stat point, and the HUD never shows "MAX".

**Key decisions:**
- `LEVEL_XP_THRESHOLDS` still lists levels 2 and 3. A level past the table needs the last listed level's XP plus `XP_PER_LEVEL_BEYOND_TABLE` (30, in `src/config/xp.ts`) for each level further, computed by `xpForLevel()` in `src/state/xp.ts`. The step is a placeholder; a growing curve may suit better later.
- `xpToNextLevel()` now always returns a number, so the HUD's "MAX" branch was removed rather than left dead.
- `validateXpTable` checks the listed levels (no gap, each above the one before) and no longer asks for a level up to a cap.
- The old tests about the cap were rewritten for the new behavior. Past the table, points equal levels gained.

**Not verified here:** how the flat step feels at high levels, and whether the HUD's XP line fits at three-digit levels.

**Files changed:** `src/config/xp.ts`, `src/state/xp.ts`, `src/state/hud.ts`, `src/state/trialRun.ts`; `tests/xp.test.ts`, `tests/stats.test.ts`, `tests/trial-run.test.ts`.

**Links:** [PRD](../../docs/prds/completed/no-level-cap.md), [Academy POC 08](../../docs/prds/completed/academy-poc-08-xp-levels.md)
