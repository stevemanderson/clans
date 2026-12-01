# Status effects 02: Enemy weapons — 2026-12-01

**What was built:** An enemy type can wield a weapon item. An armed enemy swings its melee weapon, or fires its ranged one, at its target whelp whenever the whelp is within the weapon's Range, at the weapon's cooldown. It deals no contact damage. Each hit deals the enemy's Attack plus the weapon's Attack bonus, less the whelp's Defence, and applies the weapon's effect when its chance passes. An affected whelp glows in the effect's colour and shows one coloured icon per effect on its HUD strip. The Bestiary shows each seen type's weapon. The brute wields a pike.

**Key decisions:**
- **Armed enemies attack from anywhere in Range, not only while engaged.** The engage range is 48 px (3 tiles), and the pike reaches 6 tiles and the bow 10. `enemyAttack()` checks Range centre to centre and line of sight, the same wall test engagement uses, but not the creature's mode. Movement doesn't change: an armed enemy still roams and chases as before.
- **One projectile module, two sides.** `ProjectileState.side` is `"whelp"` or `"enemy"`. The caller passes the other side as the targets: creatures for a whelp's shot, whelps (a down whelp counts as defeated) for an enemy's. The side only sets the touch radius. The scene keeps enemy shots in their own `enemyProjectiles` list, with no kill credit, so no friendly fire is possible.
- **An enemy shot carries its raw damage.** Defence comes off when it lands, against whichever whelp it hits, because a shot that misses its target can hit another whelp.
- **Whelp effects are scene-only, on `Player.effects`.** They aren't in the party record. They're cleared when the whelp goes down, so it respawns clean, and a scene restart drops them. They step at the top of `movePlayers()`, past the pause gate. Poison ignores Defence. Freeze scales `Whelp.move()` by a speed factor. A stall skips both the move and the swing.
- **The weapon is named by item id, as the PRD asks,** and resolved to its `WeaponDef` through the item's `weaponId` (`enemyWeapon()`). The startup check rejects an id that isn't an item, and an item that isn't a weapon, and names the type. Each type also gets an `attack` stat: the blob's is 1 and the brute's 3 (placeholders). Unarmed types still use `contactDamage`. For an armed type, the Bestiary's contact damage row reads None.
- **A whelp at 0 HP isn't a target,** even before `settleDefeats` downs it later in the frame. Armed creatures don't pick it, and enemy shots fly past it. A stalled whelp's weapon cooldown keeps running: `swing()` is called with the button treated as released.
- **The HUD icons** are small squares to the left of the READY badge, in the fixed effect order. `HudModel.effects` is part of the strip's redraw check.

**Patterns introduced:**
- `src/state/enemy-attack.ts`: `enemyAttack(creature, whelp, weapon, dtSec, blockedTiles, stalled)`, `enemyHitDamage()` and `enemyDamageTaken()`. `CreatureState.attackCooldownSec` sits beside the contact cooldown.
- The whelp glow is the same as the creature glow (Status effects 01), via `Whelp.showEffect(color)`. Its `glow` object is kept off the HUD camera.

**Files changed:**
- `src/config/enemy-types.ts` (`attack`, `weapon`), `src/state/enemy-types.ts` (the check, `enemyWeapon`, the Bestiary Weapon row)
- `src/state/enemy-attack.ts` (new), `src/state/creature.ts`, `src/state/projectile.ts` (`side`)
- `src/scenes/AcademyScene.ts` (`stepCreatures` armed branch, `enemyStrike`, `hitWhelp`, `stepEnemyProjectiles`, whelp effects in `movePlayers`)
- `src/entities/Whelp.ts` (glow, speed factor), `src/state/hud.ts`, `src/entities/Hud.ts` (effect icons)
- `tests/enemy-attack.test.ts` (new, in `npm test`)

**Links:** [PRD Status effects 02](../../docs/prds/completed/status-effects-02-enemy-weapons.md), [Status effects series](../../docs/prds/completed/status-effects.md), [Status effects 01](2026-12-01-status-effects-01-weapon-effects.md), [Academy POC 14: melee and ranged weapons](2026-11-29-academy-poc-14-melee-and-ranged-weapons.md)
