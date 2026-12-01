# Status effects 03: Armour and resistances — 2026-12-01

**What was built:** Shields and armour fill the off-hand, head, chest, legs and feet slots. Each piece can add Defence and a resistance to each effect. A fighter's resistances add up across everything it wears, capped at 100%, and cut an effect's strength and duration as it lands. Enemy types can wear armour too, which gives them Defence that whelp hits pass through. The Stats tab shows the Defence total and each resistance. Armour items list their Defence and resistances in the bag, and the Bestiary lists each seen type's armour.

**Key decisions:**
- **One set of rules for both sides.** `src/state/armour.ts` works on a list of worn items: `resistances()`, `armourDefence()` and `scaleEffect()`. A whelp's list comes from its equipped slots (`wornItems()`, which counts a two-hand weapon once). An enemy's comes from the `armour` item ids on its type (`enemyArmour()`).
- **Resistance scales the effect once, when it lands.** `scaleEffect(def, r)` runs after the chance roll and before `applyEffect`, so changing armour mid-effect leaves a running effect alone. Poison ticks are multiplied by `1 - r` and rounded down, and a tick that reaches 0 is dropped. Freeze's slow and duration are both cut. Lightning's stall and duration are cut but its period isn't, so stalls come as often but are shorter. It returns null when nothing is left: 100% resistance, every poison tick rounded away, or a stall shorter than one frame (`MIN_STALL_SEC`). The chance isn't cut.
- **An equip that would leave the weapon slot empty is refused.** The whelp starts holding the two-hand bow, and a shield shares its off-hand slot, so the shield would have pushed the bow off and left no weapon, and `equippedWeapon()` throws. `equipFromBag()` now returns false in that case. The PRD's path still works: equip the sword, then the shield; equipping the bow sends the shield back to the bag.
- **An equip that would take off more items than the bag has room for is refused too.** A sword and shield swapped for a two-hand weapon frees one cell for two items. `displacedBy()` works out what an equip takes off before anything changes. The player gets no message yet when an equip is refused.
- **Resistance sums are rounded** to 9 decimal places, so 0.1 + 0.2 is exactly 30% and ten 10% pieces reach the 100% cap.
- **Defence is a total, like Attack.** `whelpTotals()` now returns `defence`, `defenceBonus` and `resist`. Contact damage and enemy hits use the total, and the Stats tab shows `Defence N (+bonus)` from the frozen `gearAtOpen`, as Attack does. Whelp hits on an enemy lose the enemy's armour Defence, never going below 0 (`hitCreature()`).
- **Enemy armour checks:** each id must be an item that fills slots and isn't a weapon, and no two pieces may share a slot. Every error names the type.
- **Placeholders:** Wooden shield (Defence 1), Frost shield (1, freeze 50%), Leather cap (1), Leather vest (2, poison 10%), Leather leggings (1) and Leather boots (1, lightning 25%). There's no shop yet, so the training ground's first-completion rewards add the Frost shield, and the Brute's den adds the leather set. The brute wears the Leather vest.
- **The Status effects series is complete.** Its overview moved to `docs/prds/completed/` with all three slices.

**Patterns introduced:**
- `ItemDef.defenceBonus` and `ItemDef.resist`, checked by `validateArmourItem()` within `validateItems()`. Five new item types, one slot each.
- `EnemyType.armour` with `enemyArmour()`, plus an Armour row in the Bestiary (None when it wears nothing).
- `armourLines()` and `resistLine()` for the "Defence +1" and "Freeze resist 50%" text.

**Files changed:**
- `src/config/items.ts`, `src/config/effects.ts` (`MIN_STALL_SEC`), `src/config/enemy-types.ts`, `src/config/trials.ts` (rewards)
- `src/state/armour.ts` (new), `src/state/inventory.ts` (the check, the equip guard), `src/state/totals.ts`, `src/state/enemy-types.ts`
- `src/scenes/AcademyScene.ts` (`hitCreature`, resistances on both sides, Defence totals), `src/entities/StatsPage.ts`
- `tests/armour.test.ts` (new, in `npm test`)
- The Status effects 01 and 02 learnings entries' links to the series overview, which moved

**Links:** [PRD Status effects 03](../../docs/prds/completed/status-effects-03-armour-resistances.md), [Status effects series](../../docs/prds/completed/status-effects.md), [Status effects 02](2026-12-01-status-effects-02-enemy-weapons.md), [Academy POC 16: inventory and equipment](2026-11-29-academy-poc-16-inventory-equipment.md)
