# PRD: Status effects 03: Armour and resistances

Status: completed. 2026-12-01

### Problem
Whelps can now be poisoned, frozen and stalled (slice 02), but nothing protects against it. The head, chest, legs, feet and off-hand slots have no items to fill them.

### Goal
Shields and armour fill those slots. Each piece can add Defence and a resistance to each effect. A fighter's resistances add up across everything it wears, and they shrink an effect's strength and duration. Enemies wear armour in the same way.

### Users & Roles
- **Players:** equip a shield and armour against the effects they face, and see their totals on the Stats tab.
- **Designer (Steve):** sets each piece's Defence and resistances, and each enemy type's armour, in config.

### Product Fit
Slice 03 of `status-effects.md`. It fills the empty equipment slots, and gives the shop and Trial rewards gear to offer.

### User Journeys Affected
Changes the equip step on the inventory page and the fighting step of **Academy and Trials: the core loop**.

### Scope
**In scope:**
- New item types: `shield` (the off-hand slot) and `head-armour`, `chest-armour`, `leg-armour` and `foot-armour` (one slot each). Each is equipable, doesn't stack, and has the "Equip" option.
- On an armour item: an optional `defenceBonus` and an optional `resist` per effect kind (for example `{ freeze: 0.25 }`), checked at startup: each resistance from 0 to 1.
- Placeholder items: Wooden shield, Leather cap, Leather vest, Leather leggings and Leather boots. The shield is named for an effect, for example a Frost shield with `freeze: 0.5`.
- A fighter's resistance to an effect: the sum over everything it wears, capped at 1. Its Defence total adds every piece's Defence bonus.
- Resistance `r` scales an effect when it is applied: poison ticks are multiplied by `1 - r` (rounded down), and freeze's slow, lightning's stall and every duration likewise. At 100% the effect isn't applied.
- An optional `armour` list (item ids) on each enemy type, checked at startup, giving that enemy its Defence and resistances. Whelp hits on an enemy pass through its Defence, as an enemy's hits pass through a whelp's.
- The Stats tab: the whelp's resistance to each effect, as a percentage. Armour items' detail lines: Defence and resistances. The Bestiary: a seen type's armour.

**Out of scope:**
- Armour sets, durability and weight.
- Resistance from anything but worn items (the clans series could add it later).
- Equipping a shield with a two-hand weapon. It still fills both hands, as now.

### Requirements
- **REQ-120** Shield and armour items exist, filling the off-hand, head, chest, legs and feet slots. Each can add Defence and a resistance to each effect, as a percentage.
- **REQ-121** A fighter's resistance to an effect is the sum of the resistances of everything it wears, capped at 100%. Resistance cuts that effect's strength and duration by its percentage.
- **REQ-122** An enemy type can wear armour, named by item ids in the enemy table and checked at startup. The Bestiary shows it.
- **REQ-123** The Stats tab shows the whelp's total resistance to each effect, and an armour item's detail shows its Defence and resistances.

### Edge Cases & Constraints
- **Equipping over a filled slot** swaps the old piece back to the bag, as weapons do now.
- **An enemy's armour** must fill different slots, or the game fails at startup and names the enemy type.
- **Resistance applies once,** when the effect lands. Changing armour mid-effect doesn't change a running effect.
- **Rounding:** a poison tick that rounds down to 0 is skipped. A stall shorter than one frame is skipped.
- **The Stats tab's gear freeze** (PRD 17: the gear part frozen while the menu is open) also covers resistances.
- **State:** `resistances(equipped)` and `scaleEffect(def, r)` are plain functions with unit tests for stacking, the cap and each kind's scaling.

### Acceptance Criteria Per Requirement
- **REQ-120:** Get a Frost shield (from the shop, or a Trial reward in config) and equip it with the sword: it fills the off-hand slot. Equip the bow: the shield returns to the bag.
- **REQ-121:** With 50% freeze resistance, the brute's freeze slows the whelp by 25% for 2.5 seconds. Wear two 50% pieces: freeze doesn't land. Unit tests cover the sum, the cap and every kind's scaling.
- **REQ-122:** Give the brute a Leather vest: whelp hits on it deal less damage by the vest's Defence, and its Bestiary entry lists the vest. Give an enemy two chest pieces: the game fails at startup and names it.
- **REQ-123:** Equip the Frost shield: the Stats tab shows "Freeze resist 50%". Select it in the bag: its detail lists its Defence and resistance.

### Open Questions
- **Item values** (Defence and resistances) are placeholders for playtesting.
- **How the shop and Trials offer armour:** add the new items to the shopkeeper's starting stock and to a Trial's rewards or restock, once Steve picks which.

### Where to start
- `src/config/items.ts:30` `ITEM_TYPES` and `:46` `ITEMS`: the new types and items, with `defenceBonus` and `resist`. `src/config/equipment.ts:22` lists the slots.
- `src/state/inventory.ts:130` `equipFromBag()`: equipping into a slot already works by type. `:177` `validateItems()`: check the resistances.
- `src/state/totals.ts:22` `whelpTotals()`: add Defence bonuses and resistances. `:33` `itemGearLines()`: the armour lines.
- `src/state/effects.ts` (slice 01): scale the effect where it is applied.
- `src/config/enemy-types.ts` and `src/state/enemy-types.ts`: the enemy's `armour`, its checks and its Bestiary line.
- `src/entities/StatsPage.ts:40`: the stat lines.
