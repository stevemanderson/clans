# PRD: Clans 02: Clan attributes

Status: completed. 2026-12-01

### Problem
A clan is only a colour (slice 01). Shadow and Drone play the same.

### Goal
Each clan has attributes that change how its whelps fight. Shadow whelps sometimes poison whatever they hit. Drone whelps hit harder with swords and pikes. Attributes are data, so new clans and bonuses are config.

### Users & Roles
- **Players:** play to their clan's strengths, and read the clan's attributes on the Stats tab.
- **Designer (Steve):** gives each clan its attributes in the clan table.

### Product Fit
Slice 02 of `clans.md`. It needs status effects slice 01, since Shadow's poison is the same effect a weapon applies.

### User Journeys Affected
Changes the fighting step of **Academy and Trials: the core loop**. No step is added.

### Scope
**In scope:**
- An `attributes` list on each clan in `config/clans.ts`, of two kinds:
  - `on-hit-effect`: an effect definition from status effects slice 01, with its own chance. It is rolled on every hit the whelp lands, melee or ranged, apart from the weapon's own effect.
  - `weapon-bonus`: a list of weapon ids and a multiplier on their Attack bonus.
- Shadow: `on-hit-effect`, poison at chance 0.25, with the default poison strength.
- Drone: `weapon-bonus`, sword and pike, multiplier 1.5, rounded down.
- Startup checks: known kinds, a chance from 0 to 1, known weapon ids, and a multiplier above 0.
- The Attack total on the Stats tab includes the bonus.
- The Stats tab lists the clan's attributes: "25% chance to poison on hit", "Sword and pike +50% Attack bonus".

**Out of scope:**
- Attributes of other kinds (Defence, Speed or resistance bonuses), which are added as new kinds when a clan needs one.
- Attributes that change with level.

### Requirements
- **REQ-128** A clan can have attributes, set in the clan table and checked at startup. The Stats tab lists them.
- **REQ-129** Shadow: every hit the whelp lands has a 25% chance to apply poison, as well as its weapon's own effect.
- **REQ-130** Drone: a sword's or a pike's Attack bonus is 50% higher, rounded down.

### Edge Cases & Constraints
- **Two poisons on one hit** (a poison weapon and Shadow's roll both pass): the poison is applied once and restarts, by REQ-114.
- **Defeat credit:** a creature that Shadow's poison defeats credits that whelp, as for weapon poison.
- **Drone's bonus** applies to the weapon's Attack bonus only, not to the whelp's base Attack. The sword's 5 becomes 7, and the pike's 4 becomes 6.
- **The rolls** use the same injectable random function as weapon effects, so tests are repeatable.
- **State:** `clanAttackBonus(clan, weapon)` and `clanHitEffects(clan)` are plain functions with unit tests. `whelpTotals` takes the clan.

### Acceptance Criteria Per Requirement
- **REQ-128:** Give a clan an attribute of an unknown kind: the game fails at startup and names the clan. The Stats tab lists each clan's attributes.
- **REQ-129:** A Shadow whelp with an effectless weapon poisons roughly one hit in four against blobs. A unit test with a fixed random value covers a pass and a miss.
- **REQ-130:** A Drone whelp with a pike shows Attack 6 higher than its base on the Stats tab, where a Shadow whelp shows 4 higher. With the bow, both show the same. A unit test covers the rounding.

### Open Questions
- **Values:** 25% and +50% are Steve's starting numbers, to tune in playtesting.

### Where to start
- `src/config/clans.ts` (slice 01): add `attributes`.
- `src/state/totals.ts:22` `whelpTotals()`: apply the weapon bonus. Its callers in `src/scenes/AcademyScene.ts` (`:431`, `:700` and `:717`) pass the member's clan.
- `src/scenes/AcademyScene.ts:685` `swing()` and `:729` `stepProjectiles()`: where slice 01 applies a weapon's effect on a hit. Roll the clan's on-hit effects there too.
- `src/state/effects.ts` (status effects slice 01): `applyEffect` takes the clan's effect unchanged.
- `src/entities/StatsPage.ts:40`: the attribute lines.
