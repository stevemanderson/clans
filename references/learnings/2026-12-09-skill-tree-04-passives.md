# Skill tree 04: Passive nodes

Slice 4 of [Skill tree](../../docs/prds/completed/skill-tree.md): REQ-TREE-6 (passives). This finishes the series.

## What was built
- `TreeNode` gains a `passive` kind: a name and an effect, which is a clan attribute (`on-hit-effect`, `weapon-bonus`, `skill-cooldown`, `minion-life`) or a `stat-bonus` (Max HP, Attack, Defence, Speed).
- `state/passives.ts`: `whelpClan` merges a whelp's passives into its clan's attributes, and `refreshPassives` sets its stat bonuses. The scene's `Player.clan` is the merged clan, so `clanHitEffects`, `clanAttackBonus`, `clanSkillDef` and `clanMinionLife` needed no change.
- Stat bonuses live on `WhelpStats.bonus`, which `maxHpTotal`, `speedTotal` and `whelpTotals` add in, so the HUD, movement, healing and combat read them with no new parameter.
- Each tree has its passives, plus Storm Call and Quick Call, which need one.

## Decisions
- **The same kind adds.** A poison chance, a weapon bonus percentage, a cooldown share and a minion life share each add to the clan's own. Chances and shares stay under a ceiling.
- **Stat bonuses are never saved.** `toWhelpState` copies the five stored stats by name, and `fromWhelpState(state, clan)` works the bonus out from the unlocked nodes. The clan is a new parameter for that reason.
- **A passive takes hold when bought** (the Skills tab refreshes it). Upgrades and skills still wait for the menu to close.
- **A Max HP passive adds to current HP**, as a spent point does, so buying it does not heal.

## Watch for
- Anything that builds a whelp from a party member must call `refreshPassives` (the scene's `newPlayer` does) or load through `fromWhelpState`, or it gets no stat bonuses. `bonus` is optional, so nothing warns.
- The saved HP bound adds `largestMaxHpBonus()`, the largest per-tree sum of Max HP passives. A tree that gains Max HP passives raises it, and `saved-data.md` is regenerated with `npm run saved-data:doc`.
- A passive's weapon bonus only merges with a clan bonus naming the same weapons; otherwise it is its own attribute line.
