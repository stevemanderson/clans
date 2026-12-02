# Undead take damage — 2026-12-02

**What was built:** Creatures now fight minions. Each frame a creature that is not stalled goes for the nearest target, a whelp that is up or a minion, by centre-to-centre distance. It hits a minion by contact, by melee weapon or by projectile, for its raw damage with no Defence and no weapon effect. A minion has an HP bar and a white flash on a hit, and crumbles at 0 HP with no body, no score and no part in a whelp going down. This reverses the Raise Dead 03 rule that creatures never target a minion.

**Key decisions:**
- **One pure choice, so a later rule can replace it.** `chooseCreatureTarget(from, whelps, minions)` in `state/minion.ts` returns `{ kind, index }` or null. A tie goes to a whelp, then to the earlier one in each list. A minion at 0 HP is passed over. The scene passes the whelps that are up and the minions that are standing, so the index maps straight back.
- **Engagement is unchanged, only the target differs.** `stepCreature` still takes a point, and gained a last parameter, `targetSize` (a whelp's by default), which `isInContact` uses. A minion is touched at `CREATURE_SIZE`, so contact is two creature-sized boxes, as for a minion's own hits.
- **Enemy shots touch whelps and minions in one list.** `ProjectileTarget` gained an optional `touchPx`. The scene builds the targets as whelps first, then minions with `CREATURE_TOUCH_PX` (now exported), so a whelp wins a tie, a down whelp or a minion at 0 HP is flown past, and `hitIndex` at or past the player count maps back to a minion.
- **Damage and crumbling are split across the frame.** `damageMinion` only lowers HP (never below zero, a negative hit heals nothing). The crumble is in `settleDefeats`, after the frame's hits, so a minion at 0 HP is no target for other hits that frame. A minion whose time runs out the same frame is already removed by `stepMinions`, so nothing is paid twice.
- **`MinionState` gained `maxHp`,** the HP it rose with, for the bar. The bar and flash are modelled on `Creature`, and the bar fades with the minion.
- **Not done, by decision:** status effects on minions, armour for minions, healing, a body from a fallen minion, taunting, and per-creature target preferences.

**Patterns introduced:**
- `chooseCreatureTarget`, `damageMinion` and `minionDefeated` in `src/state/minion.ts`.
- `LiveMinion` is now a possible victim in `enemyStrike` and `hitMinion` in `AcademyScene`, beside `hitWhelp`.

**Files changed:**
- `src/state/minion.ts`, `src/state/creature.ts`, `src/state/projectile.ts`, `src/entities/Minion.ts`, `src/scenes/AcademyScene.ts`
- `tests/minion.test.ts`

**Links:** [PRD Undead take damage](../../docs/prds/completed/undead-take-damage.md), [Raise Dead 03](2026-12-01-raise-dead-03-raise-dead-and-minions.md), [Raise Dead series](../../docs/prds/completed/raise-dead.md), [Mystic and Summoner clans 02](2026-12-02-mystic-and-summoner-clans-02-summoner.md)
