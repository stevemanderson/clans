# Raise Dead 02: Skill choice — 2026-12-01

**What was built:** A clan now holds a list of skills (`Clan.skills`), the first being the starting one. When a clan has more than one, the Stats tab gets a Skill row after Range that left and right cycle through the clan's skills, wrapping at either end. The choice reaches the whelp when the menu closes. With one skill the tab reads as before. No shipped clan has two skills yet, so the row first appears when Raise Dead joins Cursed in slice 03.

**Key decisions:**
- **`skill` became `skills`.** `validateClans` checks each id against the skill table and rejects a repeat, naming the clan. `clanSkillIds(clan)` gives the list or an empty one, and a clan with none leaves the slot empty as before.
- **The party member keeps the equipped id.** `createPartyMember` takes the clan's first skill. `equipSkill(member, id, clans?)` changes it only to one of the member's clan's skills and returns false otherwise, so the slot never holds a skill the clan does not have.
- **The menu edits a copy, the scene applies it.** `MenuContext.skill` is the opener's equipped skill and `MenuContext.skills` the clan's list. The page changes `context.skill`, and `applySkillChoice` in `closeMenu` writes it back to the party member and the `Player`. Nothing about the whelp changes while the menu is open.
- **A swap is not a cooldown reset.** The cooldown belongs to the whelp's one skill slot. The pure `swapSkill(member, currentId, chosenId, state)` in `state/party.ts` applies a pick: it returns null for no pick, the same pick or a skill the clan lacks, and otherwise equips it and returns `interruptSkill(state)`, which keeps a running cooldown and ends a charge with none started. `applySkillChoice` only calls it.
- **The row's logic is pure.** `cycleSkill` and `skillRowText` are in `state/skill.ts` and tested, because the page itself needs Phaser. An empty list gives none, and a current skill not in the list gives the first.
- **The row exists only for a choice.** `StatsPage` shows the clan's `Skill:` line for one skill, and the cursor row for several, and clamps its row if the next opener has fewer rows.

**Patterns introduced:**
- `clanSkillIds` in `src/state/clans.ts`; `equipSkill` and `swapSkill` in `src/state/party.ts`; `cycleSkill` and `skillRowText` in `src/state/skill.ts`.
- `applySkillChoice` in `AcademyScene`; `MenuContext.skills`.

**Files changed:**
- `src/config/clans.ts`, `src/state/clans.ts`, `src/state/party.ts`, `src/state/skill.ts`
- `src/entities/MenuPage.ts`, `src/entities/StatsPage.ts`, `src/scenes/AcademyScene.ts`
- `tests/skill.test.ts`

**Links:** [PRD Raise Dead 02](../../docs/prds/completed/raise-dead-02-skill-choice.md), [Raise Dead series](../../docs/prds/completed/raise-dead.md), [Clan skills 01](2026-12-01-clan-skills-01-skill-slot-and-charge.md), [Raise Dead 01](2026-12-01-raise-dead-01-lingering-bodies.md)
