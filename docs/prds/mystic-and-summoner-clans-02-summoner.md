# PRD: Mystic and Summoner clans 02: Summoner

Status: draft. 2026-12-02

### Problem
There is no clan that fights through creatures of its own, and Raise Dead needs bodies to raise. A player who wants allies has to wait for a kill.

### Goal
A fifth clan, Summoner. Its skill, Summon, calls slimes next to the whelp at once. They fight for it by the minion rules built for Raise Dead, and live longer than any other clan's.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](mystic-and-summoner-clans.md).

### Product Fit
The second slice of [Mystic and Summoner clans](mystic-and-summoner-clans.md). It reuses the minions from [Raise Dead](completed/raise-dead.md) and needs nothing from Mystic, but is built after it.

### User Journeys Affected
The lobby's clan choice gains a fifth entry, and play gains Summon on the SKILL control. See the overview's diagram.

### Scope
**In scope**
- The Summoner entry in the clan table, with colours and a skill list holding Summon.
- The `minion-life` clan attribute kind: it lengthens the life of every minion the whelp makes.
- The `summon` skill kind, its checks at startup, and its use in the scene.
- Summoned and raised minions sharing one limit, and a use that calls nothing starting no cooldown.

**Out of scope**
- More slime types. The list starts with the Blob alone.
- A summon that is not a creature type, such as a turret.
- Targeting a place. Slimes appear beside the whelp.

### Requirements
Copied from the [overview](mystic-and-summoner-clans.md), where the IDs are provisional until built.

- **REQ-MS-6** Summoner is the fifth entry in the clan table, with colours that pass the same test as REQ-MS-2.
- **REQ-MS-7** Summon is a new skill kind. Its definition names the creature types it can call, how many per use, how long each lives, and the share of HP each starts with. The table's checks fail at startup, naming the skill, for an unknown type, a count below one, or a life or HP share out of range.
- **REQ-MS-8** Using Summon puts a minion of a type picked at random from its list on a free tile next to the whelp, for each one it calls, up to the whelp's minion limit. The pick is by a random source passed in, so a test can fix it.
- **REQ-MS-9** A summoned minion follows the existing minion rules: it goes for the nearest creature in sight, follows the whelp otherwise, fades and crumbles at the end of its life, is credited to its whelp, and is never targeted by creatures.
- **REQ-MS-10** Summoned and raised minions count together toward a whelp's limit. A use that calls nothing, because the limit is full, starts no cooldown.
- **REQ-MS-11** A whelp that goes down loses its summoned minions, as it does its raised ones.
- **REQ-MS-14** Summoner has a clan attribute that lengthens the life of its minions by a share, 50% to start. It is one attribute kind in the clan table, checked at startup, and the Stats tab lists it. A slime a Summoner calls lives that much longer, and a minion of another clan's whelp is unchanged.

The across-the-series requirements in the overview (REQ-MS-12, REQ-MS-13) apply to this slice too.

### Edge Cases & Constraints
- **The limit is shared.** A whelp's raised and summoned minions count together toward `minionLimit`.
- **No free tile.** Slimes use the nearest free tiles, as a respawning whelp does. With none, that slime is not called.
- **A downed whelp loses its summoned minions,** as it does its raised ones.
- **A pause or freeze** stops a slime's life, because minions are stepped below the gates.
- **The attribute applies to raised minions too.** A Summoner has no Raise Dead, but the attribute is on the whelp.
- **Colours** are suggestions, to confirm on screen: terracotta `0x9c5a2e`, sand markings `0xe6c48a`.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-MS-6, 7 | Tests: the clan and skill table checks pass, and fail naming the clan or skill for an unknown type, a count below one, or a life or HP share out of range. The colour test passes for Summoner. |
| REQ-MS-8, 10 | Tests with a fixed random source: one type, then a list of two; the number called; the limit; a full limit calling none and starting no cooldown. |
| REQ-MS-9, 11 | Tests: a summoned minion steps by the existing rules, is credited to its whelp, and is cleared when the whelp goes down. |
| REQ-MS-14 | Tests: a life with and without the attribute, rounded up. |
| All | `npm test` and `npm run build` pass. By eye: a Summoner calls slimes that fight and crumble, and they last longer than a Cursed whelp's. |

### Open Questions
- Colours and numbers are to confirm on screen and tune in playtesting.

### Where to start
Build after [Mystic](completed/mystic-and-summoner-clans-01-mystic.md) has merged.
- `src/config/skills.ts`: add `SummonSkill` to the `SkillDef` union (line 63), to `SKILL_KINDS` (line 75) and an entry to `SKILLS`. `RaiseSkill` (line 45 on) is the model, including `minionLimit` and `minionLifeSec`.
- `src/state/skill.ts`: `validateSkills` (line 173) needs a branch for the new kind. TypeScript fails to compile until it has one.
- `src/scenes/AcademyScene.ts`: `useSkill` (line 893) takes a branch per kind. Copy `raiseDead` (line 942), which makes minions and starts no cooldown when it raises nothing (`refundCooldown`, `src/state/skill.ts:297`). `freeTileNear` (line 1470) finds tiles. `stepMinions` (line 970) and `clearMinionsOf` already handle them.
- `src/state/minion.ts`: `MinionState` (line 14) holds an `EnemyType`, so a summon builds one straight from the type. The function at line 65 makes a minion from a body: add the life multiplier where its `lifeSec` is set.
- `src/config/clans.ts` and `src/state/clans.ts`: the `minion-life` kind goes in beside Mystic's `skill-cooldown`, in the same places.
- `tests/minion.test.ts` and `tests/skill.test.ts` for the patterns to copy.
