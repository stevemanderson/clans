# PRD: Support magic 01: Heal

Status: draft. 2026-12-02

### Problem
Every skill hurts something. A team has no way to look after each other, and the Mystic has only an attack.

### Goal
Heal, a skill that restores HP to every living whelp inside a ring ahead of the caster, aimed just like Raise Dead. A Mystic picks it on the Stats tab beside its attack.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](support-magic.md).

### Product Fit
The first slice of [Support magic](support-magic.md). It builds the `support` skill kind that [Haste](support-magic-02-haste.md) reuses, and needs the Mystic clan. Needs Mystic from [Mystic and Summoner clans](completed/mystic-and-summoner-clans-01-mystic.md).

### User Journeys Affected
The Mystic's Stats tab skill row cycles two skills, and a use of Heal heals the whelps in the ring. See the overview's diagram.

### Scope
**In scope**
- The `support` skill kind, its ring and its checks at startup.
- Heal: a share of each whelp's maximum HP, rounded up, never above the maximum.
- The cue at the ring and a flash on a whelp that was healed.
- Heal in the Mystic's skill list, after its attack.

**Out of scope**
- Haste (slice 02).
- Healing minions, creatures or a downed whelp.
- Curing effects. A poisoned whelp keeps its poison.
- A second skill button.

### Requirements
Copied from the [overview](support-magic.md), where the IDs are provisional until built.

- **REQ-SUP-1** A new skill kind, `support`, names an action, a ring (a distance ahead and a radius, in tiles) and the usual id, name, charge and cooldown. The skill table's checks fail at startup, naming the skill, for an unknown action or a ring with a radius below zero or a distance below zero.
- **REQ-SUP-2** Using a support skill finds every living whelp whose centre is inside the ring, the caster included, and applies the action to each. Creatures, minions and downed whelps are not affected.
- **REQ-SUP-3** Heal restores a share of each whelp's maximum HP, rounded up and never above the maximum. The share is in the skill's definition.
- **REQ-SUP-4** A use that changes no one, because no whelp is in the ring or all are at full HP, starts no cooldown and shows the nothing-happened cue.
- **REQ-SUP-5** A cue is drawn at the ring when a support skill is used, in a colour of the skill's own, and a whelp that was healed shows a brief flash. The colours are told apart from the effect, clan and join colours.
- **REQ-SUP-6** Heal is in the Mystic's skill list, after its attack. The Stats tab shows a choice for the Mystic and cycles it as it does for Cursed.

The across-the-series requirements in the overview (REQ-SUP-13, REQ-SUP-14) apply to this slice too.

### Edge Cases & Constraints
- **Everyone in the ring is healed,** the caster too if it is inside. There is no limit on the number.
- **A use that heals no one** (no whelp in the ring, or all at full HP) starts no cooldown and shows the nothing-happened cue, as Raise Dead does.
- **A downed whelp** is not in the game until it respawns, so it is not healed.
- **Poison and Heal.** Heal restores HP now, and poison goes on ticking.
- **Charging and interrupts** follow the same rules as every skill.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-SUP-1 | Tests: the checks accept a good support skill and reject an unknown action or a negative distance or radius, naming the skill. |
| REQ-SUP-2, 3 | Tests: who is in the ring (edge included, caster included, a downed whelp, a minion and a creature excluded), the heal amount with rounding, and the cap at the maximum. |
| REQ-SUP-4 | Tests: a use that changes no one starts no cooldown. |
| REQ-SUP-5, 6 | A colour test, and by eye: the cue appears at the ring, a healed whelp flashes, and the Mystic's Stats tab cycles the attack and Heal. |
| All | `npm test` and `npm run build` pass. By eye: a Mystic heals a hurt Drone in a Trial. |

### Open Questions
- Should Heal help a Summoner's slimes and a Cursed whelp's minions? Left out for now.
- Numbers and colours are to tune in playtesting.

### Where to start
Build after [Mystic](completed/mystic-and-summoner-clans-01-mystic.md) has merged.
- `src/config/skills.ts`: add `SupportSkill` to the `SkillDef` union (line 63) and `SKILL_KINDS` (line 75), and a `heal` entry in `SKILLS`. `RaiseSkill` is the model for the ring (`distanceTiles`, `radiusTiles`).
- `src/state/skill.ts`: `validateSkills` (line 173) needs a branch. `skillRingTiles` (line 292) and `skillMarkerTiles` (line 287) size the ring shown while charging. `refundCooldown` (line 297) is the no-cooldown path.
- `src/state/minion.ts`: `raiseCentre` (line 41) is the ring's centre from the whelp's position and aim. Reuse it, and add a pure `whelpsInRing` beside it.
- `src/state/whelpStats.ts`: `restoreFullHp` and `takeDamage` are there. Add a pure `heal` beside them.
- `src/scenes/AcademyScene.ts`: `useSkill` (line 893) takes a branch per kind. `raiseDead` (line 942) is the model, including its cue (`NOTHING_RAISED_COLOR` in `src/config/minion.ts`).
- `src/config/clans.ts`: Mystic's `skills` list. `tests/skill.test.ts` for the patterns.
