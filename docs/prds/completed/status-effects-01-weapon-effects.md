# PRD: Status effects 01: Weapon status effects

Status: completed. 2026-12-01

### Problem
Weapons differ only in their numbers. No hit does anything but take HP.

### Goal
Weapons carry poison, freeze or lightning, with their own chance and strength. A whelp's hits apply them to creatures, and an affected creature shows it.

### Users & Roles
- **Players:** choose a weapon for its effect and see it work on creatures.
- **Designer (Steve):** sets each weapon's effect, chance and strength in the weapon table.

### Product Fit
Slice 01 of `status-effects.md`. The effect code is general: it takes an effect and a target, not a weapon, so slice 02 (enemies hitting whelps) and the clans series (Shadow's auto-poison) reuse it.

### User Journeys Affected
Changes the fighting step of **Academy and Trials: the core loop** (see the series state diagram).

### Scope
**In scope:**
- An effect definition: a kind (`poison`, `freeze` or `lightning`), a `chance` from 0 to 1, and the kind's strength values:
  - **Poison:** `ticks` (damage per tick, default `[5, 2, 1]`) and `intervalSec` (default 3). The first tick lands on the hit.
  - **Freeze:** `slow` (default 0.5) and `durationSec` (default 5).
  - **Lightning:** `stallSec` (default 1), `everySec` (default 5) and `durationSec` (default 15). The first stall starts on the hit, so the defaults stall at 0, 5 and 10 seconds.
- An optional `effect` on each weapon in `config/weapons.ts`, checked at startup: a known kind, a chance from 0 to 1, and positive numbers.
- A hit that lands (a melee swing or a projectile) rolls the chance and applies the effect to the creature it hits.
- Per creature: poison damage, slower roaming and chasing while frozen, and no movement and no contact damage while stalled.
- A tint on an affected creature, one colour per effect. With more than one, it cycles between them.
- The weapon's effect in its detail line on the inventory and Stats pages.

**Out of scope:**
- Whelps being affected (slice 02).
- Resistance (slice 03).
- An effect from anything but a weapon hit (the clans series adds Shadow's).

### Requirements
- **REQ-110** A weapon can carry one status effect, with its own chance per hit and its own strength, set in the weapon table. A hit that lands applies it when the chance passes.
- **REQ-111** Poison deals damage that falls off over time: by default 5, then 2 three seconds later, then 1 three seconds after that.
- **REQ-112** Freeze cuts movement speed by 50% for 5 seconds by default.
- **REQ-113** Lightning stalls the target for 1 second, once every 5 seconds, for 15 seconds by default. A stalled fighter can't move or attack.
- **REQ-114** A new hit with an effect the target already has restarts that effect. Different effects run at the same time.
- **REQ-115** An affected creature's sprite shows each effect's colour: green for poison, blue for freeze, yellow for lightning.

### Edge Cases & Constraints
- **Poison ignores Defence.** Its ticks are the damage dealt.
- **Poison defeats:** a tick that brings a creature to 0 HP defeats it, and the defeat's XP and loot go to the whelp that applied the poison, as a hit's would.
- **Restart:** a second poison hit starts the ticks again from the first. A second freeze hit resets the 5 seconds. Freeze never stacks to more than one slow.
- **A frozen, stalled creature** doesn't move for the stall, and moves at half speed between stalls.
- **The chance is rolled per hit** with an injectable random function, so tests are repeatable.
- **Timers** step by frame time behind the same pause gate as the Trial timer, so menus freeze them.
- **State:** `applyEffect(effects, def)` and `stepEffects(effects, dtSec)` are plain functions. The step returns the poison damage due, the speed factor and whether the fighter is stalled. Unit tests cover each kind, a restart and two effects at once.

### Acceptance Criteria Per Requirement
- **REQ-110:** Give the sword poison at chance 1 and hit a blob: it turns green. Set the chance to 0: no hit poisons. Give a weapon an unknown effect kind: the game fails at startup and names the weapon.
- **REQ-111:** A unit test steps a poisoned creature: 5 damage at 0 seconds, 2 at 3 and 1 at 6, then nothing.
- **REQ-112:** Hit a chasing blob with a freeze weapon: it chases at half speed for 5 seconds, then at full speed. A unit test covers the speed factor.
- **REQ-113:** Hit a blob with a lightning weapon: it stops dead for about a second, three times over 15 seconds, and deals no contact damage while stopped. A unit test covers the stall windows.
- **REQ-114:** A unit test poisons a creature, steps 4 seconds, poisons it again, and finds the next tick is 5. Another applies freeze and poison together and finds both running.
- **REQ-115:** A poisoned blob is tinted green, a frozen one blue and a stalled one yellow. One with two effects cycles between their colours.

### Open Questions
- **Starting weapons:** sword = poison, pike = freeze and bow = lightning, each at chance 1 (placeholders, to tune in playtesting).

### Where to start
- `src/config/weapons.ts:13` `interface WeaponDef` and `:31` `WEAPONS`: add `effect`. Put the effect kinds and their defaults in a new `src/config/effects.ts`.
- `src/state/weapons.ts:8` `validateWeapons()`: check each effect.
- New `src/state/effects.ts` for `applyEffect` and `stepEffects`, with tests in `tests/effects.test.ts`. Add the file to the `test` script in `package.json`.
- `src/state/creature.ts:23` `CreatureState`: add the effects. `:137` `stepCreature()` and `:163` (the speed): apply the speed factor and the stall.
- `src/scenes/AcademyScene.ts:685` `swing()` (`:709` `damageCreature`) and `:729` `stepProjectiles()` (`:735`): apply the weapon's effect on a hit. `:794` `stepCreatures()`: step effects, deal poison damage and skip contact damage while stalled. `:675` `creditFrameHits()`: credit a poison defeat.
- `src/entities/Creature.ts:39`: the sprite to tint.
- `src/state/totals.ts:33` `itemGearLines()`: add the effect line.
