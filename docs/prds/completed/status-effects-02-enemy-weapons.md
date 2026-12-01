# PRD: Status effects 02: Enemy weapons

Status: completed. 2026-12-01

### Problem
Creatures only bump into whelps for contact damage. They can't carry a weapon, so nothing can poison, freeze or stall a whelp, and every enemy fights the same way.

### Goal
An enemy type can wield a weapon from the item table and attack with it, melee or ranged, as a whelp does. Its weapon's effect lands on the whelps it hits, and an affected whelp shows it on its sprite and its HUD strip.

### Users & Roles
- **Players:** face armed enemies, and see which effects are on their whelp.
- **Designer (Steve):** gives an enemy type a weapon in the enemy table.

### Product Fit
Slice 02 of `status-effects.md`. Enemies use the whelp's weapons, so a new weapon serves both sides.

### User Journeys Affected
Changes the fighting step of **Academy and Trials: the core loop**.

```mermaid
flowchart LR
    engage[Enemy engages a whelp] --> armed{Wields a weapon?}
    armed -- no --> contact[Contact damage, as now]
    armed -- melee --> swing[Swings when the whelp is in range]
    armed -- ranged --> shoot[Fires at the whelp when in range]
    swing --> hit[Damage, and the weapon's effect if its chance passes]
    shoot --> hit
```

### Scope
**In scope:**
- An `attack` stat and an optional `weapon` (an item id) on each enemy type, checked at startup: the item must exist and be a weapon.
- An armed enemy that is engaging a whelp attacks it with its weapon:
  - **Melee:** when the whelp is within the weapon's range, it swings at the weapon's cooldown and hits that whelp. It is drawn with the whelp's swing arc.
  - **Ranged:** when the whelp is within the weapon's range, it fires a projectile at the whelp's position at the weapon's cooldown. The projectile stops at the first whelp or wall.
  - It deals no contact damage.
- Damage: the enemy's `attack` plus the weapon's Attack bonus, through the whelp's Defence as contact damage is now.
- The weapon's effect on a whelp it hits, with slice 01's rules. A frozen whelp moves slower, and a stalled whelp can't move or attack.
- The effect tint on whelp sprites, and one small coloured icon per effect on the whelp's HUD strip.
- The weapon on the Bestiary page, for seen types.
- The brute wields a pike in the second sample Trial (placeholder).

**Out of scope:**
- Enemy armour (slice 03).
- Enemies dropping their weapon.
- Smarter enemy movement: keeping its distance with a bow, or dodging.
- Friendly fire. Enemy projectiles never hit enemies, and whelp projectiles never hit whelps.

### Requirements
- **REQ-116** An enemy type can wield a weapon, named by item id in the enemy table and checked at startup.
- **REQ-117** An enemy with a melee weapon swings at its target whelp in range, and one with a ranged weapon fires a projectile at it, both at the weapon's cooldown. The damage is the enemy's Attack plus the weapon's Attack bonus, less the whelp's Defence. An enemy without a weapon deals contact damage as now.
- **REQ-118** An enemy's weapon effect applies to whelps it hits, by REQ-110 to REQ-114. An affected whelp's sprite shows the tint, and its HUD strip shows an icon for each effect.
- **REQ-119** The Bestiary shows each seen enemy type's weapon.

### Edge Cases & Constraints
- **A down whelp** is not a target, as now. An enemy projectile in flight when its target goes down flies on and can hit another whelp.
- **A stalled enemy** doesn't swing or fire.
- **A whelp that respawns** has no effects.
- **Poison defeats a whelp:** it goes down as from any damage, and it counts toward the Trial wipe.
- **The enemy's attack cooldown** lives on its creature state, alongside the contact cooldown.
- **State:** the enemy's attack decision (`enemyAttack(creature, whelp, weapon, dtSec)`) is a plain function, tested without Phaser. Enemy projectiles reuse `state/projectile.ts` with a side marker.

### Acceptance Criteria Per Requirement
- **REQ-116:** Give the blob a weapon item id that doesn't exist: the game fails at startup and names the enemy type. Give it a whelp scale: it fails, because a scale isn't a weapon.
- **REQ-117:** Fight the brute with a pike: it swings from up to 6 tiles and doesn't bump for contact damage. Give a blob a bow: it fires at the whelp from range, and the projectile stops at a wall. An unarmed blob deals contact damage as before. A unit test covers the damage sum and Defence.
- **REQ-118:** Give the brute's pike freeze: a hit slows the whelp to half speed for 5 seconds, its sprite is blue, and its HUD strip shows a freeze icon until the effect ends.
- **REQ-119:** Defeat the brute: its Bestiary entry shows "Weapon: Pike". A type not yet seen still shows "???".

### Open Questions
- **Enemy attack values:** the blob's `attack` takes its current contact damage (1), and the brute's takes 3 (placeholders).

### Where to start
- `src/config/enemy-types.ts:5` `interface EnemyType` and `:22` `ENEMY_TYPES`: add `attack` and `weapon`.
- `src/state/enemy-types.ts:14` `validateEnemyTypes()`: check the weapon item. `:33` `bestiaryLines()`: add the weapon line.
- `src/state/creature.ts:137` `stepCreature()`: the engage mode the attack decision runs in. `src/state/combat.ts:50` `stepAttack()` is the cooldown model.
- `src/state/projectile.ts:40` `createProjectile()` and `:56` `stepProjectile()`: add the side, so enemy shots test against whelps.
- `src/scenes/AcademyScene.ts:794` `stepCreatures()` (`:807`, contact damage): branch on the weapon. `:638` `movePlayers()`: apply the speed factor and the stall to whelps.
- `src/state/whelpStats.ts:72` `moveSpeedPx()` and `:92` `contactDamageTaken()`: speed and Defence.
- `src/state/hud.ts:50` `hudModel()` and `src/entities/Hud.ts:76` `update()`: add the effect icons, beside the READY badge.
