# Growth stages 01: Stages, bonus, strip and notice

Slice 1 of [Growth stages](../../docs/prds/completed/growth-stages.md): REQ-1 to REQ-7 and REQ-12.

## What was built
- `config/stages.ts` is the one table of stages (id, name, start level, bonus per stat). It replaces `WHELP_LABEL` and the README's placeholder names.
- `state/stage.ts` holds the pure rules: `stageForLevel`, `stageBonus`, `stageNotice`, `stageMaxHpGain`, `validateStageTable` (run at scene start beside `validateXpTable`) and the text builders for the strip and the Stats tab.
- The stage is never stored. Every total reads it from `stats.level`.

## Decisions
- **Max HP and Speed totals are derived, not stored.** `maxHpTotal(stats)` and `speedTotal(stats)` in `state/whelpStats.ts` add the bonus; `heal`, `restoreFullHp`, the HUD, movement and the scene's wipe reset use them. `whelpTotals` gained `maxHp`, `speed` and `stage`, and its `attack` and `defence` include the stage bonus. `attackBonus` and `defenceBonus` stay gear-only.
- **`grantXp` raises current HP** by the Max HP the stage added (`stageMaxHpGain`), so a whelp at full HP stays at full.
- **Save validation had to change.** A full-HP whelp in a later stage holds more HP than the stored `maxHp`, so `hp` is checked against `maxHp` plus the stage's Max HP bonus. The saved-data doc was regenerated; the format and version are unchanged (the version bump is slice 2).
- **The notice** is `HudStrip.showNotice`, a text across the top of that whelp's strip for 4 s. The scene works it out from the level before and after a kill, so several levels at once show only the stage reached.
- **Existing tests:** the three HUD text expectations in `tests/xp.test.ts` now include the stage name (`Lv 1 Welp  XP 0 / 30`). That is the changed behaviour (REQ-7), not a regression.

## Not done here
Sex, the lobby step and the version bump (slice 2), and the drawings and sizes (slice 3).
