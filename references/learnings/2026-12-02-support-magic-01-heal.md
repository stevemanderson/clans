# Support magic 01: Heal — 2026-12-02
**What was built:** Heal, the Mystic's second skill, and the `support` skill kind it uses: it restores 40% of maximum HP (rounded up) to every living whelp in a ring ahead of the caster, the caster included.

**Key decisions:**
- `support` is a new skill kind with an `action` (`SupportAction`, only `heal` for now, so Haste adds a member), a ring (`distanceTiles`, `radiusTiles`, both zero or more) and its own cue `color`. `validateSkills` rejects an unknown action, a negative distance or radius and a heal share outside 0 to 1, naming the skill.
- The ring's centre is `raiseCentre`, shared with Raise Dead. Who is in it is the pure `whelpsInRing(centre, whelps, radiusPx)` in `state/minion.ts`; the caller says which whelps are up, so a downed whelp is left out. Minions and creatures are never passed in.
- `heal(stats, fraction)` in `state/whelpStats.ts` returns the HP gained, so the scene tells a whelp at full HP (no change) from one that was healed.
- A use that changes no one returns false from `useSkill`, so the cooldown is refunded as for Raise Dead, and the ring shows in grey (`NOTHING_RAISED_COLOR`, shared with Raise Dead).
- The charge marker and ring reuse `skillMarkerTiles` and `skillRingTiles`, which now read a support skill's distance and radius.
- Cue colour is near-white (`0xf4f4ff`), at least 40 apart from every clan, join, effect and creature colour, checked in `tests/skill.test.ts`.

**Patterns introduced:**
- `Whelp.flash(color)`: a brief tint-fill (one timer, so a second flash restarts it) flash, for a healed whelp.
- Mystic's skill list is `["arcane-nova", "heal"]`; the Stats tab cycles it with the existing skill row.

**Files changed:** `src/config/skills.ts`, `src/config/clans.ts`, `src/config/minion.ts`, `src/state/skill.ts`, `src/state/minion.ts`, `src/state/whelpStats.ts`, `src/entities/Whelp.ts`, `src/scenes/AcademyScene.ts` (`useSupport`), `tests/skill.test.ts`.

**Not verified by test:** `AcademyScene.useSupport` and `Whelp.flash` (they need Phaser): the ring and flash on screen, the grey no-change cue and the refunded cooldown, and a Mystic healing a hurt Drone in a Trial. Numbers and colours are to tune in playtesting.

**Links:** [PRD](../../docs/prds/completed/support-magic-01-heal.md), [Mystic and Summoner clans 01: Mystic](2026-12-02-mystic-and-summoner-clans-01-mystic.md), [Raise Dead 03: Raise Dead and minions](2026-12-01-raise-dead-03-raise-dead-and-minions.md).
