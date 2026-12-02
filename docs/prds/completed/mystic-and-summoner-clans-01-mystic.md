# PRD: Mystic and Summoner clans 01: Mystic

Status: completed. 2026-12-02
### Problem
The game has three clans and all three fight with a single bolt, ball or swipe. There is no caster whose strength is using its skill often, and no clan for the support magic that follows.

### Goal
A fourth clan, Mystic, in the lobby. A Mystic whelp has its own colours, cools its skills down faster, and uses Arcane Nova, a burst of arcane magic that hurts every creature around it.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](../mystic-and-summoner-clans.md).

### Product Fit
The first slice of [Mystic and Summoner clans](../mystic-and-summoner-clans.md). It is also the clan [Support magic](../support-magic.md) builds on, so it goes first.

### User Journeys Affected
The lobby's clan choice gains a fourth entry, and play gains Arcane Nova on the SKILL control. Nothing else changes. See the overview's diagram.

### Scope
**In scope**
- The Mystic entry in the clan table, with colours and a skill list holding Arcane Nova.
- The `skill-cooldown` clan attribute kind, checked at startup, listed on the Stats tab and applied to a whelp's skill cooldown.
- Arcane Nova in the skill table, as a `sweep` with a full-circle arc.
- A test that keeps Mystic's colours apart from every other colour.

**Out of scope**
- Summoner (slice 02).
- Heal and Haste, which [Support magic](../support-magic.md) adds to Mystic's list.
- Changing the charge time. Only the cooldown is shortened.

### Requirements
Copied from the [overview](../mystic-and-summoner-clans.md), where the IDs are provisional until built.

- **REQ-MS-1** Mystic is the fourth entry in the clan table, with a body colour and marking colour, checked at startup like every clan.
- **REQ-MS-2** Mystic's colours are told apart from every other clan's colours, the join colours, the effect colours and the creature colours, by a test.
- **REQ-MS-3** Mystic has a clan attribute that shortens its skill cooldowns by a share, 25% to start. It is one attribute kind in the clan table, checked at startup, and the Stats tab lists it.
- **REQ-MS-4** Mystic's skill is Arcane Nova, in the skill table. Used, it hurts every living creature in a full circle around the whelp, for the whelp's Attack total times a multiplier, rounded down, through the normal hit path so resistances and kill credit count.
- **REQ-MS-5** The skill's cooldown for a Mystic whelp is shortened by the attribute, and for another clan is unchanged. The charge time is not shortened.

The across-the-series requirements in the overview (REQ-MS-12, REQ-MS-13) apply to this slice too.

### Edge Cases & Constraints
- **Five clans in the lobby** (four after this slice, five after the next). The choice already wraps, so check the narrowest screen by eye.
- **The cooldown share applies to every skill the Mystic holds**, so it stays right when Heal and Haste arrive.
- **Other clans' cooldowns are unchanged.** A Drone using Power Swipe waits as long as before.
- **Colours** are suggestions, to confirm on screen: rose `0xd8607f`, cream markings `0xffe6c8`.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-MS-1 to 3 | Tests: the clan table check passes with Mystic, rejects a bad cooldown share naming the clan, and the colour test passes. |
| REQ-MS-4 | Tests: a full circle hits every living creature within reach on all sides, none beyond it, applies the multiplier rounded down, and goes through the normal hit path (resistance, kill credit). |
| REQ-MS-5 | Tests: a Mystic's cooldown is the table's times 0.75; another clan's is not; the charge time is not changed. |
| All | `npm test` and `npm run build` pass. By eye: pick Mystic in the lobby, use Arcane Nova among creatures; the Stats tab lists the cooldown line. |

### Open Questions
- Colours and numbers are to confirm on screen and tune in playtesting.

### Where to start
- `src/config/clans.ts`: the `CLANS` table (add Mystic after Cursed, line 35 on), `ClanAttribute` and `CLAN_ATTRIBUTE_KINDS` (line 8 and 15) for the new `skill-cooldown` kind.
- `src/state/clans.ts`: `validateAttribute` (line 41) to check the new kind, and `clanAttributeLines` (line 71) for the Stats tab line.
- `src/config/skills.ts`: the `SKILLS` table (line 79 on). Copy the `power-swipe` entry and set `halfAngleDeg: 180`. `sweepTargets` is in `src/state/skill.ts:86`, so check it handles a full circle.
- `src/scenes/AcademyScene.ts`: `useSweep` (line 913) draws and hits the arc. `movePlayers` (line 809) passes the skill def to `stepSkill` (`src/state/skill.ts:45`). Apply the clan's cooldown share there, to a copy of the def, and leave the table alone.
- `tests/skill.test.ts` lines 207 to 224: the colour-distance check for Cursed. Copy it for Mystic and extend it to the other clans. `tests/clans.test.ts` for the table checks.
