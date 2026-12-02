# PRD: Clan skills 03: Shadow Lightning

Status: completed. 2026-12-01

### Problem
Shadow's clan identity is a chance to poison on a hit. It is a number, not something the player does.

### Goal
Shadow whelps charge Lightning: hold for two seconds, steer, and release to strike a line of creatures with a bolt that stalls them.

### Users & Roles
- **Shadow players.**

### Product Fit
Uses the lightning status effect already in the game ([Status effects](status-effects.md)) as the point of the skill, and shows a third skill kind, after a melee sweep and a projectile.

### User Journeys Affected
Play only.

```mermaid
flowchart LR
    hold[Hold SKILL 2 s, steer] --> release[Release]
    release --> bolt[Bolt strikes along the aim at once, up to its reach or the first wall]
    bolt --> hit[Every living creature on the line takes damage and is stalled]
```

### Scope
**In scope**
- A `bolt` skill kind and the Lightning skill, set as Shadow's skill.
- A bolt drawn on the map.

**Out of scope**
- Chaining between creatures, and any change to the lightning effect itself.
- Bolts that hurt whelps.

### Requirements
- **REQ-156 Bolt kind.** A third skill kind, `bolt`, with a damage multiplier on the whelp's Attack total, a reach in tiles, a width in tiles, and a lightning effect definition built with `lightning()`. Checked at startup, errors naming the skill.
- **REQ-157 Lightning.** Charge 2 s, cooldown 5 s, multiplier 1.5, reach 8 tiles, width 1 tile, an effect with a chance of 1. Shadow's clan names it as its skill.
- **REQ-158 Strike.** On use, the bolt hits at once along the aim, from the whelp to its reach or to the first wall, whichever is nearer. Every living creature whose centre is within half the width of that line takes the whelp's Attack total times the multiplier, rounded down, and has the skill's lightning effect applied through the normal path, so it stalls and resistances count. No weapon effect or clan effect is rolled. Kills credit the whelp.
- **REQ-159 Feedback.** A jagged line is drawn from the whelp to the bolt's end for a moment, then removed, as a map-space object the HUD camera ignores.
- **REQ-160 Pure rules.** The bolt's end point and its target choice are pure functions with tests.
- **REQ-161 Series check.** With all three clans in a Trial, each whelp can charge and use its own skill, and Shadow's poison attribute, Drone's weapon bonus and plain ATTACK work as before.

### Edge Cases & Constraints
- **A wall in the first tile** gives a bolt of no length that hits nothing, and the cooldown still starts.
- **A creature behind a wall** is not hit.
- **A creature already stalled** has its effect restarted by the normal rule, not stacked.
- **Placeholders:** numbers are starting values.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-156, REQ-157 | Tests: a bad field fails with the skill's name; Shadow's skill resolves. |
| REQ-158, REQ-160 | Tests: creatures on, off and behind the line, rounding, the effect applied once per creature, credit. In play: a bolt down a row of blobs stalls each. |
| REQ-159 | By eye: the line shows and is gone. |
| REQ-161 | A three-player Trial, one of each clan. |
| All | `npm test` and `npm run build` pass. |

### Build notes
- A bolt's line has no round cap: a creature must lie between the whelp and the bolt's end, and within half the width of the line. A creature just behind the wall the bolt stopped at is not hit.
- The bolt's effect goes through the same path as a weapon's (`applyHitEffects`), so Shadow's armoured enemies' resistances count and the effect rolls its chance of 1.

- A bolt also stops at the map edge, as a projectile does. Like a projectile, it tests a point against walls, so a diagonal bolt can slip through two wall tiles that meet only at a corner.

### Open Questions
- **Shadow's balance.** Shadow keeps its poison attribute and gains a skill, while Drone and Cursed gain a skill alone. Tune after play.

### Where to start
Build after [Cursed and Fireball](clan-skills-02-cursed-and-fireball.md) has merged.
- `src/config/clans.ts:25`: set Shadow's skill id. `src/config/skills.ts`: the kind and entry.
- `src/scenes/AcademyScene.ts`: `useSkill`'s branch for `bolt`. `swing` (`:796`) and `hitCreature`/`applyHitEffects` are the model for the hit, and `src/state/obstacles.ts` for stopping at a wall.
- `src/config/effects.ts:48` (`lightning()`), `src/state/effects.ts` (`applyEffect`) for the stall.
- `src/entities/SwingArc.ts` is the model for the bolt's line.
