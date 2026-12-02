# PRD: Raise Dead 03: Raise Dead and minions

Status: completed. 2026-12-01

### Problem
Bodies linger and a Cursed whelp can choose between skills, but nothing can be done with a body.

### Goal
Raise Dead: a Cursed whelp charges the skill, steers a ring onto the bodies it wants, and on release they rise as minions. Each minion chases the nearest creature, hits it, and crumbles when its time is up. Kills a minion makes are the whelp's.

### Users & Roles
- **Cursed players** who choose Raise Dead.

### Product Fit
Gives the Cursed clan its necromancy, as [Raise Dead](raise-dead.md) sets out, and makes a kill feed the next fight.

### User Journeys Affected
Play only.

```mermaid
stateDiagram-v2
    [*] --> Rising: a body in the ring is raised
    Rising --> Fighting: it has a creature in sight
    Rising --> Following: it has none
    Fighting --> Following: its target is defeated or lost
    Following --> Fighting: a creature comes in sight
    Fighting --> Crumbled: time runs out
    Following --> Crumbled: time runs out
    Fighting --> Crumbled: its whelp is down
    Following --> Crumbled: its whelp is down
    Crumbled --> [*]
```

### Scope
**In scope**
- A `raise` skill kind and the Raise Dead skill, added to Cursed's skill list.
- Minions: their state, their movement and attack, their time, their drawing.
- The ring shown while charging.

**Out of scope**
- Monsters attacking minions, minions with skills or items, and effects from their hits.
- Raising a body twice, or a minion leaving a body.
- A Cursed attribute.

### Requirements
- **REQ-175 Raise kind.** A third kind of skill, `raise`, with a distance, a radius, a most-raised count, a minion count limit, a minion's life in seconds and the share of its type's HP it rises with. It is checked at startup, every error naming the skill.
- **REQ-176 Raise Dead.** Charge 2.5 s, cooldown 8 s. The ring's centre is 4 tiles from the whelp along the aim, its radius is 3 tiles, up to 3 bodies are raised in one use, each whelp can have at most 3 minions at once, a minion lives 20 s and rises with half its type's HP, rounded up. Cursed's skill list becomes Fireball then Raise Dead, so Fireball is still the starting skill.
- **REQ-177 Ring.** While Raise Dead charges, a ring of the skill's radius is drawn at the centre point along the aim, moving as the aim is steered, beside the aim marker, and removed when the charge ends. The ring is a map-space object.
- **REQ-178 Raising.** On use, every body whose centre is within the radius of the centre point is a candidate. The nearest to the centre rise first, up to the most raised and up to the free places under the whelp's limit. A body that rises is removed from the body list.
- **REQ-179 Nothing to raise.** If no body rises (none in the ring, or the limit is full), the use does not start the cooldown, and the charge is spent. A short message-free cue (the ring flashing off) tells the player.
- **REQ-180 Minion.** A minion has its enemy type, a position, its HP and time left, an attack cooldown and its owner. It is made at its body's position. Minions are in their own list, apart from the creature list and the bodies.
- **REQ-181 Movement.** Each frame a minion goes for the nearest living creature within 6 tiles with a clear line, at its type's chase speed. With none, it follows its whelp at the type's roam speed and stops within 2 tiles of it. It stops at walls and obstacles as a creature does, and never leaves the map.
- **REQ-182 Attack.** When a minion touches a creature and its attack cooldown has run out, it hits that creature and the cooldown starts again at the creature contact cooldown (1 s). The hit is its type's contact damage, or for an armed type its Attack stat plus its weapon's Attack bonus, less the creature's Defence, never below zero, and it does not apply a status effect. It hits every kind of creature alike, in melee only.
- **REQ-183 Credit.** A creature a minion defeats counts as defeated by its whelp: the XP, the loot and the kill credit for goals and results go to that whelp, as if it had struck the blow. Each such defeat leaves a body.
- **REQ-184 Time and crumbling.** A minion's time counts down while play runs, and freezes with the menus as everything else does. At zero, and when its whelp goes down, it is removed with no body, and a whelp's minions are cleared when the scene ends.
- **REQ-185 Not hurt.** Creatures do not target, hit or fire at minions, and minions take no damage. A creature's engagement and contact are about whelps only, as now.
- **REQ-186 Drawing.** A minion is drawn as its type's sprite with a pale mint glow in the Cursed clan's marking colour, so it reads as raised and not wild. In the last 3 s its opacity falls. It has no hit bar. It is above the bodies and level with the creatures.
- **REQ-187 Stats tab.** With Raise Dead chosen, the Stats tab's skill row names it. The strip shows no minion count in this slice.
- **REQ-188 Cooldown and swap.** Raise Dead's cooldown and charge follow slice 02: swapping keeps the cooldown, and every interrupt ends a charge with none started.
- **REQ-189 Safe maps.** On a safe map the skill does nothing, as every skill does.
- **REQ-190 Pure rules and tests.** The ring's centre, the choice of bodies to raise, a minion's step (target, movement, attack and time) and the limit are pure functions in `src/state/minion.ts`, with tests: nearest-first order, the most raised, the limit, no body in the ring, a target in and out of sight and behind a wall, the attack cooldown, the damage with and without armour, time running out.

### Edge Cases & Constraints
- **A body at the edge of the ring** counts when its centre is on the radius.
- **Several whelps** each have their own minions and limit, and a body goes to whichever whelp raises it first in frame order.
- **A minion and a whelp** may overlap. Neither blocks the other.
- **A creature reachable only through a wall** is not a target. A minion with no clear line follows its whelp.
- **An enemy that respawns** is a new creature, and a minion picks it up like any.
- **A Trial ending** clears the minions with the scene. Goals count defeats however they came.
- **Chains:** a minion's kill leaves a body, which a later use may raise. The limit and the times bound it.
- **Placeholders:** every number is a starting value.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-175, REQ-176 | Tests: a bad field fails naming the skill; Cursed's list is Fireball then Raise Dead and the starting skill is Fireball. |
| REQ-177 | By eye: the ring follows the steered aim and disappears on release or interrupt. |
| REQ-178, REQ-179, REQ-190 | Tests of nearest-first, the most raised, the limit and the nothing-raised case with no cooldown. In play: three bodies rise, a fourth does not. |
| REQ-180, REQ-181 | Tests of a minion's step. In play: a minion goes for a creature, follows the whelp when none is near, and does not go through walls. |
| REQ-182, REQ-183 | Tests of damage and of the credited whelp. In play: a minion's kill gives its whelp XP and counts toward a Trial's goal. |
| REQ-184, REQ-185 | Tests of the time. In play: minions crumble at their time and when the whelp is downed; a monster ignores them. |
| REQ-186, REQ-187 | By eye: the glow, the fade and the Stats row. |
| REQ-188, REQ-189 | Tests for the swap; in play, the Academy does nothing. |
| All | `npm test` and `npm run build` pass. Fireball, the other skills and plain attacks are unchanged. |

### Build notes
- A minion with nothing to fight follows its whelp at its type's **chase** speed, not its roam speed as REQ-181 first said: the roam speed is slower than a whelp's, so a minion would be left behind.
- `raisedBodies` takes the free places as a number, so a full limit (zero or below) raises none and the use starts no cooldown (REQ-179). The scene refunds the cooldown by setting the skill state's cooldown to zero, which is why `useSkill` returns whether it did anything.
- Creature-against-minion contact uses two creature-sized boxes, not the whelp's, so a minion and a creature touch at one creature width.
- Only bodies the whelp can see rise: a body whose line from the whelp crosses a wall is skipped, as a minion's sight is. A creature at 0 HP but not yet marked defeated this frame is no target and takes no hit.
- The Stats tab's Skill row (Raise Dead 02) is now live for Cursed: its two skills are Fireball, the start, and Raise Dead.

### Open Questions
- **Should minions take damage?** Not here. If they can, monsters need a target rule: nearest of a whelp or a minion, or whelps first.
- **Should a minion keep its type's weapon?** This slice makes them melee only. A raised archer could keep its bow.
- **A minion can catch on a wall corner.** It heads straight for a creature in sight and slides along each axis, but a creature just past an inside corner can stall it until its time runs out. Pathing is out of scope here.
- **Is 8 s too short a cooldown** for a skill that needs a body each time? It is a guess.

### Where to start
Build after [Skill choice](raise-dead-02-skill-choice.md) has merged.
- `src/config/skills.ts`: add `RaiseSkill` to the `SkillDef` union and `SKILL_KINDS`, and the Raise Dead entry. `validateSkills` (`src/state/skill.ts`) takes a branch. `src/config/clans.ts`: Cursed's `skills`.
- `src/scenes/AcademyScene.ts`: `useSkill` (the exhaustive kind check) gets a branch, which returns whether anything was raised; `stepPlayerSkill` and the use frame refund the cooldown when it did not (set `p.skill.cooldownSec` to 0). `throwFireball` and `strikeBolt` are the model for a kind's method. Minions step in `update` beside `stepCreatures`, and clear in `settleDefeats` where a whelp goes down (`p.skill = interruptSkill(...)`) and in `create`.
- `src/state/creature.ts`: `isInContact`, `creatureHitsObstacle` and `nextPosition` (`src/state/movement.ts`) are the movement and contact the minion reuses. `segmentHitsBlockedTile` (`src/state/obstacles.ts`) is the line of sight. `src/state/enemy-attack.ts` has the armed damage (`enemyHitDamage`).
- Credit: `this.frameHits.push({ creature, by })` and `hitCreature` in the scene, as `useSweep` does it.
- `src/entities/Creature.ts` for the sprite and glow (`drawGlow`); `src/entities/SkillCharge.ts` for the marker, which gets the ring.
- New `src/state/minion.ts` and `tests/minion.test.ts`; add it to the `test` script in `package.json`.
