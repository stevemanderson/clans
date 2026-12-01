# Status effects 01: Weapon status effects — 2026-12-01

**What was built:** A weapon can carry one status effect: poison, freeze or lightning, each with its own chance and strength. A landed hit (melee swing or projectile) rolls the chance and applies the effect to the creature. Poison deals 5, 2 and 1 three seconds apart. Freeze halves speed for 5 seconds. Lightning stalls the creature for 1 second at 0, 5 and 10 seconds, with no movement and no contact damage while stalled. An affected creature glows in the effect's colour. The inventory detail and the Stats tab show the weapon's effect, e.g. `Poison 100%`.

**Key decisions:**
- **Effects take a definition and a target, not a weapon.** `applyEffect(effects, def)` and `stepEffects(effects, dtSec)` in `src/state/effects.ts` know nothing of weapons or creatures. `stepEffects` returns the poison damage due, a speed factor and a stalled flag. Slice 02 (enemies hitting whelps) and Clans 02 (Shadow's auto-poison) reuse them unchanged.
- **At most one of each kind per fighter.** `ActiveEffects` has one optional slot per kind. A repeat hit replaces that slot, which restarts it (REQ-114), and freeze can never stack.
- **The hit frame is time 0.** Poison's first tick, the freeze slow and the first lightning stall all land on the frame the hit lands. `stepEffects` uses the time at the frame's start for the stall and freeze, and the time at its end for which poison ticks are due, so one long frame still lands every tick due.
- **Lightning's stall must be shorter than its period.** The startup check rejects `stallSec >= everySec`, which would stall the creature for the whole duration.
- **Strengths default through builders.** `poison(chance)`, `freeze(chance)` and `lightning(chance)` in `config/effects.ts` fill in the PRD's default strengths. A weapon entry names only the chance, plus any strength that differs. The effect is checked inside `validateWeapons()`, so its error names the weapon.
- **The colour is a glow, not a multiply tint.** A multiply tint on the teal blob turns poison and lightning both green. A square of the effect's colour drawn just behind the sprite shows the true colour as a rim. With several effects it cycles every 0.3 s.
- **Poison defeat credit.** The scene remembers each creature's poisoner (`poisonedBy`). When a tick takes the creature's HP from above 0 to 0, it sets `hitBy` to the poisoner, so the killing tick pays its poisoner as a killing hit would. A hit that already took HP to 0 that frame keeps the credit.
- Effects step in `stepCreatures()`, which sits past the pause gate, so menus freeze them. They also step with no whelp up, so poison keeps ticking.

**Patterns introduced:**
- `CreatureState.effects` and an optional `CreatureStatus { speedFactor, stalled }` argument to `stepCreature()`. A stalled creature doesn't move, lands no hit, and doesn't count as wedged.
- `rollsEffect(def, random)` with an injected random, for repeatable tests.
- `WhelpTotals.effect` carries the weapon's effect to the Stats tab, through `gearAtOpen`.

**Files changed:**
- `src/config/effects.ts`, `src/state/effects.ts` (new)
- `src/config/weapons.ts` (`effect`; sword poison, bow lightning, pike freeze, all at chance 1 as placeholders), `src/state/weapons.ts` (the check)
- `src/state/creature.ts` (effects, status in the step), `src/entities/Creature.ts` (the glow)
- `src/scenes/AcademyScene.ts` (`applyHitEffect` on swing and projectile hits, effects in `stepCreatures`, `poisonedBy`)
- `src/state/totals.ts`, `src/entities/StatsPage.ts` (the effect line)
- `tests/effects.test.ts` (new, in `npm test`), `tests/totals.test.ts`

**Links:** [PRD Status effects 01](../../docs/prds/completed/status-effects-01-weapon-effects.md), [Status effects series](../../docs/prds/completed/status-effects.md), [Academy POC 17: weapon stats](2026-11-29-academy-poc-17-weapon-stats.md), [Academy POC 14: melee and ranged weapons](2026-11-29-academy-poc-14-melee-and-ranged-weapons.md)
