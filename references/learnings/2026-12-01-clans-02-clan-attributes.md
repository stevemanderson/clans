# Clans 02: Clan attributes — 2026-12-01

**What was built:** Each clan has a list of attributes in the clan table. Shadow whelps have a 25% chance to poison on every hit they land, as well as their weapon's own effect. Drone whelps get a 50% higher Attack bonus from swords and pikes, rounded down: the sword's 5 becomes 7 and the pike's 4 becomes 6. The Stats tab lists the clan's attributes under its name, and its Attack total includes Drone's bonus.

**Key decisions:**
- **Attributes are a tagged union with two kinds.** `on-hit-effect` holds an effect definition from Status effects 01, built with `poison(chance)` just as a weapon's is. `weapon-bonus` holds weapon ids and a multiplier. A new kind (a Defence or Speed bonus) is a new member of the union, plus a branch in the startup check and in the attribute text.
- **The clan bonus changes only the weapon's part.** `clanAttackBonus(clan, weapon)` multiplies the weapon's Attack bonus by every matching multiplier and rounds down once. `whelpTotals(stats, inv, clan?)` uses it, so the bracketed gear part on the Stats tab and each hit's damage both include it. With no clan given, the totals are unchanged, so older callers and tests didn't need to change.
- **A hit rolls the weapon's effect, then the clan's, independently.** When two rolls of the same kind pass on one hit (a poison sword and Shadow's poison), the effect is applied once, from the first in the list (the weapon's). It restarts as by REQ-114. A projectile copies its shooter's clan effects when fired, as it copies the weapon's effect.
- **The scene's `Player` holds its `Clan`**, resolved once in `newPlayer`. Hits, totals and the menu read `p.clan`, and nothing looks the clan up again per frame. `MenuContext.clanName` became `MenuContext.clan`.
- **The clan table is checked in `LobbyScene.create()`**, as in Clans 01. The check now covers attributes too, and every error names the clan.
- **The Clans series is complete.** Its overview moved to `docs/prds/completed/` with both slices.

**Patterns introduced:**
- `ClanAttribute` and `CLAN_ATTRIBUTE_KINDS` in `src/config/clans.ts`. `clanAttackBonus`, `clanHitEffects` and `clanAttributeLines` in `src/state/clans.ts`.
- `EFFECT_VERBS` in `src/config/effects.ts`, for "chance to poison on hit" style text.
- `applyHitEffects(index, effects, by)` in the scene, which takes the weapon's effect and the clan's effects as one list.

**Files changed:**
- `src/config/clans.ts`, `src/config/effects.ts`, `src/state/clans.ts`, `src/state/totals.ts`
- `src/scenes/AcademyScene.ts` (`Player.clan`, `LiveProjectile.clanEffects`, `applyHitEffects`, totals calls), `src/entities/MenuPage.ts`, `src/entities/StatsPage.ts`, `src/entities/InventoryPage.ts` (the bag's Attack line includes the clan bonus, through `itemGearLines(item, clan)`)
- `tests/clans.test.ts` (attribute checks, text, rolls, rounding, totals)
- The Clans 01 learnings entry's link to the series overview, which moved

**Links:** [PRD Clans 02](../../docs/prds/completed/clans-02-clan-attributes.md), [Clans series](../../docs/prds/completed/clans.md), [Clans 01: Clan select](2026-12-01-clans-01-clan-select.md), [Status effects 01](2026-12-01-status-effects-01-weapon-effects.md)
