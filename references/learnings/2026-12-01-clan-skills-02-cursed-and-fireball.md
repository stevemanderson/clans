# Clan skills 02: Cursed and Fireball — 2026-12-01

**What was built:** A third clan, Cursed, in sea green with pale mint markings and no attribute yet. Its skill is Fireball: charge for 3 seconds (rooted, steering with the move input), release, and a ball flies along the aim up to 8 tiles. It bursts on the first living creature, on a wall, or at the end of its reach. Every living creature within 1.5 tiles of the burst takes 2.5 times the whelp's Attack total, rounded down. The lobby's clan choice now wraps over three clans.

**Key decisions:**
- **`stepProjectile` reports where it ended.** `ProjectileStep.endAt` is the point it touched a creature, the last free point before a wall (so a fireball fired inside a wall bursts at the whelp), or the map edge or end of reach. The bow ignores it. A new `Touch` shape carries the point out of `firstTouch`.
- **The ball reuses the projectile rules.** `createSkillProjectile(origin, dir, speed, reach)` makes a whelp-side `ProjectileState` with no weapon, and the scene steps it with `stepProjectile`. Its `damage` field is unused: the burst deals the damage, from the totals when it was thrown.
- **The burst is a pure target choice.** `burstTargets(point, creatures, radiusPx)` returns every living creature whose centre is within the radius, edge included. The hit creature is one of them. The burst rolls no weapon effect and no clan effect, and hurts creatures only.
- **`SkillDef` became a union of kinds.** `SkillBase & (SweepSkill | BurstSkill)`. `useSkill` branches on `kind` into `useSweep` and `throwFireball`, and `validateSkills` has a branch per kind. Lightning adds the third.
- **Fireballs are their own list in the scene**, beside the bow's projectiles. They are stepped after the bow's and before credit is settled in the same frame, so a burst's kills are credited that frame. Respawn clears a whelp's fireballs with no burst, as it clears spit.
- **Colours are checked by a test.** Cursed's body must be at least 60 apart in RGB from the join colours, the effect colours, the brute and the other clans. The poison green and the join green are the near neighbours, which is why it is a blue-leaning sea green and not a sickly one.

**Patterns introduced:**
- `BurstSkill` and the Fireball entry in `src/config/skills.ts`; `burstTargets` in `src/state/skill.ts`; `createSkillProjectile` and `endAt` in `src/state/projectile.ts`.
- `Fireball` and `playBurstRing` in `src/entities/Fireball.ts`.
- `LiveFireball`, `throwFireball`, `stepFireballs` and `burst` in `AcademyScene`.

**Files changed:**
- `src/config/clans.ts`, `src/config/skills.ts`, `src/state/skill.ts`, `src/state/projectile.ts`
- `src/scenes/AcademyScene.ts`, `src/entities/Fireball.ts` (new)
- `tests/skill.test.ts` (clan, colours, kind, flight, burst), `tests/clans.test.ts`

**Links:** [PRD Clan skills 02](../../docs/prds/completed/clan-skills-02-cursed-and-fireball.md), [Clan skills series](../../docs/prds/completed/clan-skills.md), [Clan skills 01](2026-12-01-clan-skills-01-skill-slot-and-charge.md), [Academy POC 14](2026-11-29-academy-poc-14-melee-and-ranged-weapons.md)
