# Mystic and Summoner clans 01: Mystic — 2026-12-02
**What was built:** The fourth clan, Mystic: rose body with cream markings, skill cooldowns 25% shorter, and Arcane Nova, a full-circle burst that hurts every living creature around the whelp.

**Key decisions:**
- The cooldown share is a clan attribute (`skill-cooldown`), not a field on the skill. It then covers every skill a Mystic holds, so Heal and Haste need no change when they arrive.
- It is applied to a copy of the skill def (`clanSkillDef`) at the one place the scene steps the skill. The skill table stays the single source of numbers, the charge time is untouched, and other clans get the same def back.
- Arcane Nova is a `sweep` with `halfAngleDeg: 180`, so it reuses `sweepTargets` and `useSweep` and goes through the normal hit path (resistances, kill credit, clan on-hit effects). No new skill kind.
- A full-circle sweep has no direction, so its charge marker is a ring around the whelp (marker length 0, ring at the reach) instead of a line along the aim.
- The cooldown share must be at least 0.01 and below 1. A smaller share rounds to no change and would show "-0%".

**Patterns introduced:**
- `ClanAttribute` kind `skill-cooldown` (`reduction`), checked in `validateAttribute`, listed by `clanAttributeLines` as "Skill cooldown -25%".
- `clanSkillDef(clan, def)` in `state/clans.ts`: a clan's view of a skill def. Use it for any later clan change to a skill's timing.
- The Mystic colour test in `tests/skill.test.ts` covers bodies and markings against every join, effect, creature and clan colour. Copy it for the next clan.
- Adding a clan changes the lobby wrap tests, which name the clan count.

**Files changed:** `src/config/clans.ts` (Mystic entry, attribute kind), `src/config/skills.ts` (Arcane Nova), `src/state/clans.ts` (validation, line, `clanSkillDef`), `src/state/skill.ts` (full-circle marker and ring), `src/scenes/AcademyScene.ts` (`stepPlayerSkill` uses `clanSkillDef`), `tests/clans.test.ts`, `tests/skill.test.ts`.

**Not verified by test:** that the scene passes `clanSkillDef(p.clan, p.skillDef)` to `stepSkill` (it needs Phaser), the ring marker on screen, and five clans in the lobby on the narrowest screen.

**Links:** [PRD](../../docs/prds/completed/mystic-and-summoner-clans-01-mystic.md), [Raise Dead 02: Skill choice](2026-12-01-raise-dead-02-skill-choice.md) (a clan's skill list), [Clan skills 03: Shadow Lightning](2026-12-01-clan-skills-03-shadow-lightning.md).
