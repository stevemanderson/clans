# PRD: Growth stages

Status: draft. 2026-12-02

### Problem
A whelp is a whelp for ever. Levels are uncapped and only add stat points, so a long-lived character never changes. The design has always had the whelp growing through stages, and the README still carries placeholder stage names. The designer has now drawn the male stages.

### Goal
A whelp passes through three stages, Welp, Fledgling and Integrum, as its level rises. Each stage gives it a stat bonus and a new look, and the player sees which stage it is in. A character also has a sex, male or female, which picks the body drawn for it. Only the male bodies exist so far.

![The male Welp, Fledgling and Integrum bodies](growth-stages-male.png)

### Users & Roles
- **Players:** feel a long-played character grow up, and see it.
- **Designer (Steve):** tunes the stage levels and bonuses as config, and adds the female art later without a code change.

### Product Fit
Finishes the growth thread from [Academy POC](completed/academy-poc.md), whose out-of-scope list named "growth stages beyond Whelp", and gives levels past the table ([No level cap](completed/no-level-cap.md)) a visible meaning. It sits beside the [Skill tree](skill-tree.md), which may later gate tiers by stage. That is not done here.

### User Journeys Affected
Levelling up gains a third result, a stage change at set levels. Creating a character gains a sex choice.

```mermaid
stateDiagram-v2
    [*] --> Welp
    Welp --> Fledgling: reach the Fledgling level
    Fledgling --> Integrum: reach the Integrum level
    Integrum --> [*]
```

```mermaid
flowchart LR
    kill[Defeat creatures] --> level[Level up]
    level --> stage{Level reaches a stage level?}
    stage -- no --> stat[Stat point, as now]
    stage -- yes --> grow[New stage: bonus and look change, notice shown]
    grow --> stat
```

### Scope
**In scope:** the three stages and their names; the stage as a pure function of level; per-stage stat bonuses; the stage shown on the HUD strip and Stats tab; a sex field on characters and guest whelps, chosen when a character is made; a saved-data version bump; stage- and sex-keyed placeholder drawing on the sheet's proportions.

**Out of scope:** female art (the male look stands in for female until it is drawn); a stage cap on levels; stage-gated skills or clans; a stage choice or rite; networked play, which sends snapshots and can show the stage later; the real pixel art (this slice draws stand-ins from the sheet's proportions); changing a character's sex after creation.

### Requirements
- **REQ-1** There are three stages, in order: Welp, Fledgling, Integrum. Both sexes share these names. Their names live in config and replace the placeholder `WHELP_LABEL` and the README's "fledgling, adept, adult".
- **REQ-2** A table in config gives the level at which each stage after Welp begins. Welp is level 1. The levels are placeholders: Fledgling at 10, Integrum at 25.
- **REQ-3** A whelp's stage is a pure function of its level. It is never stored, so it cannot disagree with the level.
- **REQ-4** Each stage has a bonus for each of Max HP, Attack, Defence and Speed, kept in a config table. Welp's bonus is zero. The bonus is added to the whelp's total after points are spent, the way equipment is, and it does not change the points a player has to spend.
- **REQ-5** The bonus is in force whenever the stage is, in play, on the Stats tab totals, and for a saved character loaded again. A level that crosses a stage level raises current HP by the Max HP the stage added, so the change is never a loss.
- **REQ-6** When a whelp's level crosses a stage level, a notice shows the new stage's name on that whelp's strip, in the style of the existing level-up and save notices. Several levels gained at once show only the stage reached.
- **REQ-7** The HUD strip and the Stats tab show the stage name beside the level.
- **REQ-8** A character and a guest whelp have a sex, `male` or `female`. The lobby seat asks for it when a character is made, before the name. A guest picks it too.
- **REQ-9** A saved character and a session's guest whelp store the sex. The saved-data version rises to 2, and an upgrade step gives every older record `male`. A record with another sex value is refused, with a message, like any invalid field. The saved-data reference is regenerated.
- **REQ-10** A table in config maps each sex and stage to the drawing used for it. Where a sex has no drawing for a stage, the male one is used, so female characters work from the first build.
- **REQ-11** The whelp is drawn by the table in REQ-10, scaled by a per-stage size in config (Welp smallest, Integrum largest, as on the sheet). The clan colour still shows.
- **REQ-12** The stage and sex change nothing else: the clan, skills, the shop, Trials and network play behave as before.

### Edge Cases & Constraints
- **Level 1 and a new character:** Welp, no bonus, no notice.
- **A saved level already past a stage level:** the character loads in that stage with its bonus, with no notice.
- **A jump over a stage level:** a multi-level gain that crosses it shows one notice. One that crosses both shows the last stage only.
- **A very high level:** stays Integrum. The bonus does not grow.
- **An old save:** loads as male, with the stage its level gives.
- **Hitbox:** `WHELP_SIZE` is the hitbox and the movement bound in many places. This PRD changes only the drawn size. See the open question.
- **Style:** all values are placeholders for playtesting, like the other config tables. No Phaser import in the stage rule, so tests run without it.

### Acceptance Criteria Per Requirement
- **REQ-1** A test lists the stage names in order and the config has no other source of them.
- **REQ-2** Tests: levels 1, 9, 10, 24, 25 and 500 give Welp, Welp, Fledgling, Fledgling, Integrum, Integrum. A table out of order, or not starting at Welp, is refused at load, as the XP table is.
- **REQ-3** The stage function takes a level and returns a stage; no save field holds it.
- **REQ-4** Tests: a whelp's totals at each stage equal points plus equipment plus the stage bonus; Welp equals today's totals.
- **REQ-5** A test crosses a stage level and checks HP rises by the added Max HP and never exceeds the new Max HP. A character saved at Integrum loads with the bonus.
- **REQ-6** A test of the pure notice rule: one level into Fledgling gives a notice, a level within a stage gives none, a two-stage jump gives the last.
- **REQ-7** A test of the strip and tab text builders shows the stage name.
- **REQ-8** A test of the lobby seat machine: the sex step comes before the name, and its effect carries the choice.
- **REQ-9** Tests: a version 1 record loads as male; a version 2 record round-trips; `"other"` is refused; the generated saved-data doc matches `npm run saved-data:doc`.
- **REQ-10** A test: every sex and stage resolves to a drawing, and a female stage with none returns the male one.
- **REQ-11** Playing the build, a Welp, a Fledgling and an Integrum look different and grow in size.
- **REQ-12** The existing test suite passes unchanged apart from the new fields in fixtures.

### Open Questions
- **Real stage levels and bonuses.** The levels (10, 25) and bonuses are guesses. What should Integrum be worth against a fully point-spent Fledgling?
- **Hitbox growth.** Should a bigger body be hit more easily? It is more honest, but `WHELP_SIZE` is used by aim, contact and the skill meter. Proposal: not in this PRD.
- **Female art.** The sheet is marked M/. When does the female art arrive? The stage names are settled: both sexes share them.
- **Network play.** Snapshots should later carry stage and sex. Proposal: add it in the network series, as nothing needs it before.

### Where to start
- `src/config/xp.ts`: the table and its validation (`validateXpTable` in `src/state/xp.ts`) are the model for the stage-level table.
- `src/config/stats.ts` and `src/state/totals.ts`: where equipment adds to the stat totals; the stage bonus is added the same way. `src/state/whelpStats.ts` for HP on a level-up.
- `src/config/whelp.ts`: `WHELP_LABEL` is replaced by the stage names. `src/entities/Whelp.ts:12` draws the sprite (`SPRITE_SIZE`).
- `src/entities/Hud.ts:168`: the second text row, level and XP; add the stage. `src/entities/StatsPage.ts` for the tab.
- `src/config/save.ts`: `SAVE_VERSION`, `SAVE_VERSION_HISTORY`, `whelpFields`; `UPGRADE_STEPS` in `src/state/save.ts`. `src/state/characters.ts` is the lobby seat machine.
- Build order, three slices, each finished and verified before the next: (1) stages, bonus, HUD and notice (REQ-1 to 7, 12); (2) sex, the lobby step and the save version (REQ-8, 9); (3) the drawings and sizes (REQ-10, 11). Each is built in this session in its own worktree, cut from `main` after the previous one has merged.
