# PRD: Status effects

Status: draft. 2026-12-01

### Problem
Every hit in the game does one thing: it takes HP. Weapons differ only in Attack, Range and cooldown, and creatures differ only in their numbers. There is no way to slow, stall or wear down a target, and nothing to protect against it.

### Goal
Weapons carry status effects (poison, freeze and lightning) that their hits apply. Enemies wield weapons and wear armour, as whelps do, so whelps can be affected too. Shields and armour resist effects, and the resistances of every piece a fighter wears stack.

### Users & Roles
- **Players:** pick weapons for their effects and armour for its resistances, and see who is affected.
- **Designer (Steve):** gives each weapon its effect, chance and strength, gives each enemy type its gear, and gives each armour piece its resistances, all in config.

### Product Fit
Adds depth to combat and a reason to choose between items, which also gives the shop (`shop.md`) something to sell. Effects are built as a general mechanism, not a weapon feature. Clan attributes (`clans.md`) apply them too, and later spells can.

### User Journeys Affected
Changes the fighting step of **Academy and Trials: the core loop**. An effect runs its course on a fighter, whelp or enemy:

```mermaid
stateDiagram-v2
    [*] --> Affected: hit by a weapon with an effect (its chance passes)
    Affected --> Affected: hit again by the same effect (it restarts)
    Affected --> [*]: duration runs out
    Affected --> [*]: fighter defeated
```

### Scope
**In scope (the series):**
- Three effects: poison (damage that falls off over time), freeze (slower movement) and lightning (repeated short stalls).
- An effect on a weapon, with its own chance and strength.
- Enemy types that wield a weapon from the item table and attack with it, and wear armour.
- Shields and armour pieces with Defence and per-effect resistances, stacked across everything a fighter wears.
- A tint on an affected sprite, and an icon on an affected whelp's HUD strip.

**Out of scope (later work):**
- Effects from anything other than a hit: spells, traps or the ground.
- Effects that help (healing over time, haste).
- Enemies dropping their gear.
- Real effect art and audio.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. Requirement IDs continue from the shop series (REQ-109).

| # | PRD | Adds |
|---|---|---|
| 01 | [Weapon status effects](completed/status-effects-01-weapon-effects.md) | Poison, freeze and lightning on weapons. Whelps' hits apply them to creatures, shown by a tint |
| 02 | [Enemy weapons](completed/status-effects-02-enemy-weapons.md) | Enemy types wield a weapon and attack with it. Their hits apply its effect to whelps, shown on the HUD strip |
| 03 | [Armour and resistances](status-effects-03-armour-resistances.md) | Shields and armour with Defence and resistances, stacked, worn by whelps and enemies |

### Requirements

**Slice 01: Weapon status effects**
- **REQ-110** A weapon can carry one status effect, with its own chance per hit and its own strength, set in the weapon table. A hit that lands applies it when the chance passes.
- **REQ-111** Poison deals damage that falls off over time: by default 5, then 2 three seconds later, then 1 three seconds after that.
- **REQ-112** Freeze cuts movement speed by 50% for 5 seconds by default.
- **REQ-113** Lightning stalls the target for 1 second, once every 5 seconds, for 15 seconds by default. A stalled fighter can't move or attack.
- **REQ-114** A new hit with an effect the target already has restarts that effect. Different effects run at the same time.
- **REQ-115** An affected creature's sprite shows each effect's colour: green for poison, blue for freeze, yellow for lightning.

**Slice 02: Enemy weapons**
- **REQ-116** An enemy type can wield a weapon, named by item id in the enemy table and checked at startup.
- **REQ-117** An enemy with a melee weapon swings at its target whelp in range, and one with a ranged weapon fires a projectile at it, both at the weapon's cooldown. The damage is the enemy's Attack plus the weapon's Attack bonus, less the whelp's Defence. An enemy without a weapon deals contact damage as now.
- **REQ-118** An enemy's weapon effect applies to whelps it hits, by REQ-110 to REQ-114. An affected whelp's sprite shows the tint, and its HUD strip shows an icon for each effect.
- **REQ-119** The Bestiary shows each seen enemy type's weapon.

**Slice 03: Armour and resistances**
- **REQ-120** Shield and armour items exist, filling the off-hand, head, chest, legs and feet slots. Each can add Defence and a resistance to each effect, as a percentage.
- **REQ-121** A fighter's resistance to an effect is the sum of the resistances of everything it wears, capped at 100%. Resistance cuts that effect's strength and duration by its percentage.
- **REQ-122** An enemy type can wear armour, named by item ids in the enemy table and checked at startup. The Bestiary shows it.
- **REQ-123** The Stats tab shows the whelp's total resistance to each effect, and an armour item's detail shows its Defence and resistances.

### Edge Cases & Constraints
- **A fighter defeated while affected** loses every effect. A whelp respawns clean.
- **The pause menu, chest page and shop page** freeze effect timers, as they freeze the Trial timer.
- **Returning to the Academy** clears every effect.
- **Poison can defeat.** A tick that brings a fighter to 0 HP defeats it, and a creature defeated by poison credits the whelp that applied it.
- **State:** effects are plain state on each fighter, stepped by frame time in pure functions, testable without Phaser (stack decision).
- **Performance:** 60 fps with four whelps and a Trial's monsters, each carrying all three effects.

### Acceptance Criteria Per Requirement
Each slice's PRD states the criteria for its own requirements. The series is done when slice 03 is merged and a whelp in armour fights an armed enemy in a Trial: the enemy's weapon effect lands on the whelp, its armour shrinks the effect, and the whelp's own weapon effect lands on the enemy.

### Open Questions
- **Effect numbers** are placeholders for playtesting, and every weapon's effect, chance and strength too.
- **Which starting weapon gets which effect:** suggested sword = poison, pike = freeze, bow = lightning.
