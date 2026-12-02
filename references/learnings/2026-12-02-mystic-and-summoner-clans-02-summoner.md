# Mystic and Summoner clans 02: Summoner — 2026-12-02
**What was built:** The fifth clan, Summoner: terracotta body with sand markings, minions that live 50% longer, and Summon, which calls two slimes beside the whelp at once.

**Key decisions:**
- Summon is a new skill kind (`summon`) with its own fields: `types`, `count`, `minionLimit`, `minionLifeSec`, `hpFraction`. It is checked at startup by `validateSkills` (unknown type, count or limit below 1, life or HP share out of range).
- The pick of type is `summonedTypes(types, count, freePlaces, random)` in `state/minion.ts`. The random source is a parameter, so a test fixes it. The scene passes `Math.random`.
- The limit is shared: the scene counts every minion the whelp owns, raised or summoned, against the skill's `minionLimit`. A use that calls nothing returns false, so `useSkill` refunds the cooldown as Raise Dead does.
- Slimes take the nearest open tiles to the whelp, never a blocked tile, a living whelp's tile or another minion's. With no tile left, the rest are not called.
- The life attribute (`minion-life`, `increase`) is applied by `clanMinionLife(clan, baseSec)` in `state/clans.ts`, at both places the scene creates a minion, so a Raise Dead cast by a clan with the attribute gets it too. The result is rounded up. `createMinion` is unchanged and knows nothing of clans.
- A summon has no marker and no ring: the slimes appear beside the whelp, so `skillMarkerTiles` and `skillRingTiles` return 0.

**Patterns introduced:**
- `ClanAttribute` kind `minion-life`, listed on the Stats tab as "Minion life +50%".
- A summon is built from a type with `createMinion({ type, position }, ...)`: it needs no body.

**Files changed:** `src/config/clans.ts`, `src/config/skills.ts`, `src/state/clans.ts`, `src/state/skill.ts`, `src/state/minion.ts`, `src/scenes/AcademyScene.ts` (`summon`, `raiseDead` life), `tests/clans.test.ts`, `tests/skill.test.ts`, `tests/minion.test.ts`.

**Not verified by test:** `AcademyScene.summon` (it needs Phaser): the tiles chosen, the shared limit with raised minions and the refunded cooldown, and the colours and numbers on screen.

**Links:** [PRD](../../docs/prds/completed/mystic-and-summoner-clans-02-summoner.md), [Mystic and Summoner clans 01: Mystic](2026-12-02-mystic-and-summoner-clans-01-mystic.md), [Raise Dead 03: Raise Dead and minions](2026-12-01-raise-dead-03-raise-dead-and-minions.md).
