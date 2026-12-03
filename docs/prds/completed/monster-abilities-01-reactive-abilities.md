# PRD: Monster abilities 01: Reactive abilities

Status: completed. 2026-12-02

### Problem
Every enemy takes a hit and does nothing in return. The designer's Monster Abilities sheet names three reactive abilities, Counteract, Recoil and Prismatic, that fire when the holder is hit. None exist.

### Goal
An enemy type can carry reactive abilities. A whelp hit that lands on such an enemy can make it counterattack, guard itself, or put a status effect on the attacker, all through the normal hit path and all covered by tests.

### Users & Roles
Players fighting enemies in Trials. The designer, who gives an enemy type its abilities by adding data to one table.

### Product Fit
Gives each monster a distinct way to fight back, so the monster designs in the next slice play differently and not only look different.

### User Journeys Affected
A whelp's landed hit on a creature gains an extra step.

```mermaid
flowchart TD
  A[Whelp hit lands on creature] --> B[Damage after Defence]
  B --> C{Creature defeated?}
  C -- yes --> D[No reaction]
  C -- no --> E{Has a reactive ability whose trigger matches the hit source?}
  E -- no --> F[Done]
  E -- yes --> G{Off cooldown and chance roll passes?}
  G -- no --> F
  G -- yes --> H[Run the ability, start its cooldown]
```

### Scope
In scope: the three abilities on enemy types, reacting to whelp hits. A hit source tag (physical, magic, status) on each whelp-to-creature hit. A data field on the enemy type. The Bestiary line for an ability.

Out of scope: the player holding these abilities (a later slice, see Open Questions), new monsters (slice 02), art, and sound.

### Requirements
- REQ-MA-1: An enemy type may list reactive abilities, each with a kind, a trigger set, a chance from 0 to 1 and a cooldown in seconds. An unknown kind, an empty trigger set, a chance outside 0 to 1 or a negative cooldown fails at startup, as the other tables do.
- REQ-MA-2: Every whelp hit on a creature carries a source: `physical` (weapon swing or projectile), `magic` (a skill: Arcane Nova, Fireball, lightning bolt) or `status` (an effect landing on the creature). A hit on a creature reacts only when its source is in the ability's trigger set.
- REQ-MA-3: A creature reacts only if it survives the hit, is not stalled by lightning, and the ability is off cooldown. It then rolls the chance. A passed roll runs the ability and starts its cooldown; a failed roll does not start the cooldown.
- REQ-MA-4: Counteract (triggers: physical, magic): the creature strikes the attacking whelp for its own Attack, less the whelp's Defence, through the normal whelp-damage path, with no effect from a weapon. It needs no line of sight and works at any range a hit can land.
- REQ-MA-5: Recoil (triggers: physical, magic, status): the creature guards for a short time, taking reduced damage from whelp hits. The guard is one timed value on the creature state, refreshed (not stacked) by a second trigger.
- REQ-MA-6: Prismatic (triggers: physical, magic): the creature puts a status effect on the attacking whelp. The effect is one of poison, freeze or lightning, picked once per type in the table, and it passes through the whelp's resistances as any enemy effect does.
- REQ-MA-7: Several abilities on one type each react to the same hit, in table order, each with its own cooldown. A whelp defeated by an earlier ability in the same hit is not hit again.
- REQ-MA-8: The Bestiary line for a seen type names its abilities and, in one clause, what each does. An unseen type still reads "???".
- REQ-MA-9: The abilities' numbers (counter damage, guard share and duration, Prismatic effect) are config, with placeholder values to tune in playtesting.

### Edge Cases & Constraints
- A hit that defeats the creature never triggers a reaction.
- A poison tick on a creature is a `status` hit only when it lands a new effect, not on each tick, so Recoil cannot fire every three seconds.
- Minion hits do not trigger reactions in this slice. A minion's owner is the attacker for none of them.
- Two whelps hitting in one frame each get their own reaction, sharing the creature's one cooldown, so the second finds it on cooldown.
- A whelp respawning or at 0 HP is never a target.
- Pure state in `src/state`, no Phaser import, so every requirement has a unit test.

### Acceptance Criteria Per Requirement
- REQ-MA-1: tests for each rejection at startup, and a valid table passes.
- REQ-MA-2: a test per call site tag: weapon swing, projectile, Arcane Nova, Fireball, lightning bolt, an effect landing.
- REQ-MA-3: tests for defeat, stall, cooldown running, chance 0 and chance 1 (with an injected random).
- REQ-MA-4: a counter on a whelp reduces its HP by Attack less Defence, never below 0 damage.
- REQ-MA-5: damage taken while guarding is reduced; a second trigger refreshes the timer.
- REQ-MA-6: the effect lands on the whelp; a resisting whelp takes it cut or not at all.
- REQ-MA-7: two abilities on one hit both run in order; a whelp at 0 HP stops the chain.
- REQ-MA-8: the Bestiary test lists a seen type's abilities and hides an unseen type's.
- REQ-MA-9: no ability number appears in code outside the config.

### Open Questions
- Recoil's sheet text says "triggers defensive ability". This PRD reads that as a timed guard (REQ-MA-5). The designer should confirm, or name the defensive ability it should trigger.
- Prismatic's effect: fixed per type (as written) or random among the three each time?
- Should the player get these abilities in a later slice, through clan attributes, skills or gear? Sheet says "both player and monster". The slice is one box, so it is left for slice 03.

### Where to start
- `src/scenes/AcademyScene.ts:1343` `hitCreature(index, raw)` is the one place a whelp's damage lands on a creature. Give it the attacker and a source tag, and call a new reaction step after the damage.
- Call sites to tag: weapon swing `:1010` and `:1273`, projectile `:1148` and `:1300`, Fireball burst `:1207`, lightning bolt `:1177`, `applyHitEffects` `:1320` for `status`.
- `src/scenes/AcademyScene.ts:1487` `hitWhelp` is the existing path for damage and an effect on a whelp. Counteract and Prismatic should go through it.
- `src/config/enemy-types.ts` is the table. Add an optional `reactive` list, and validate it in `src/state/enemy-types.ts:18` `validateEnemyTypes`, next to the weapon and armour checks.
- New pure module `src/state/reactive.ts`, with `tests/reactive.test.ts`, after `src/state/effects.ts` (`rollsEffect` with an injected random is the model).
- `src/state/creature.ts:20` `CreatureState` takes the guard timer and the ability cooldowns, beside `attackCooldownSec` and `effects`.
- `src/state/enemy-types.ts:97` `bestiaryLines` for REQ-MA-8.
