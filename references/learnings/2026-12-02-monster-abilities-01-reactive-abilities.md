# Monster abilities 01: Reactive abilities — 2026-12-02
**What was built:** An enemy type can list reactive abilities (Counteract, Recoil, Prismatic) that fire when a whelp's hit lands on it. Every whelp hit on a creature now carries a source tag, and a new reaction step runs after the damage.

**Key decisions:**
- One pure module (`state/reactive.ts`) owns the rules. `reactTo` takes an injected random, an `attackerUp` check and a `run` callback, and returns the creature's new state. It never touches a whelp, so the scene decides how a counter or effect lands.
- Counteract and Prismatic go through the existing whelp paths. `hitWhelp` was split so `effectOnWhelp` is shared, which keeps Defence and resistances in one place.
- Guard and ability cooldowns live on `CreatureState`. `stepCreature` rebuilds that state field by field, so a new field must be copied in both of its literals.
- A guarded hit rounds up and never drops a hit that did damage to 0. The PRD left rounding open.
- A new effect landing is one `status` hit per blow, however many effects land. A creature a landing effect stalls does not answer it, as REQ-MA-3 says of a stalled creature. A code review found both.
- A minion's hit passes no attacker, so it never reacts.
- A sweep skill names its source (`source`, default physical). The bolt and Fireball are tagged magic in the scene.

**Patterns introduced:**
- `config/reactive.ts`: kinds, `HitSource`, every ability number, the Bestiary clauses.
- `EnemyType.reactive`, checked by `validateReactive` inside `validateEnemyTypes`.
- `stepReactive` ticks the timers in the scene's creature loop, before the creature's own step.
- An "Abilities" row in the Bestiary: one line per ability, `None` for a type without, `???` unseen.

**Files changed:** `src/config/reactive.ts`, `src/state/reactive.ts`, `tests/reactive.test.ts` (new); `src/state/creature.ts`, `src/state/enemy-types.ts`, `src/config/enemy-types.ts`, `src/config/skills.ts`, `src/scenes/AcademyScene.ts` (`hitCreature`, `react`, `effectOnWhelp`, `applyHitEffects`).

**Links:** [PRD](../../docs/prds/completed/monster-abilities-01-reactive-abilities.md). Slice 02 adds the monsters that use these.
