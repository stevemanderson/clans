# PRD: Undead take damage

Status: draft. 2026-12-02

### Problem
Minions raised by [Raise Dead](completed/raise-dead-03-raise-dead-and-minions.md) cannot be hurt and monsters ignore them. A minion is a free damage source that lasts its full 20 seconds whatever it fights, so raising the dead carries no risk and no cost beyond a body, and a pack of monsters walks past them to reach the whelp.

### Goal
Monsters fight minions. A creature goes for the nearest target, whelp or minion, hits it, and a minion that runs out of HP crumbles. Minions become a screen for the whelp that raised them, with a price.

### Users & Roles
- **Cursed players**, whose minions now soak hits and die.
- **Every player in a shared fight**, since monsters may turn on a minion rather than their whelp.
- **Designer (Steve):** the minion's toughness is one number, its HP share, on the skill.

### Product Fit
Settles the first open question of the [Raise Dead](completed/raise-dead.md) series. It makes Raise Dead a trade (spend bodies, buy time) and not a free pet, and it lets a whelp's Defence and positioning matter beside it.

### User Journeys Affected
Play only.

```mermaid
flowchart TD
    A["Creature picks the nearest target: a whelp that is up, or a minion"] --> B{"Target in engage range with a clear line?"}
    B -- no --> C["Roams as now"]
    B -- yes --> D["Chases and hits it"]
    D --> E{"Target is a minion"}
    E -- yes --> F["Minion loses HP"]
    F --> G{"HP at 0?"}
    G -- yes --> H["Minion crumbles, no body"]
    G -- no --> A
    E -- no --> I["Whelp takes the hit as now"]
```

### Scope
**In scope**
- Creatures choose among whelps and minions, and hit minions by contact, by melee weapon and by projectile.
- A minion's HP, its bar and its hit flash, and its crumbling at 0 HP.

**Out of scope**
- Status effects on minions: a creature's poison, freeze or lightning does not land on one.
- Armour or Defence for minions: they take the raw hit.
- A minion that is healed, or that leaves a body when it falls.
- Taunting, or a way for a whelp to make creatures prefer it or a minion.
- Per-creature preferences: a creature that goes for the target it is strongest against, such as a weaker whelp. Nearest is the rule for every creature in this PRD.
- Whelps' skills hurting minions: friendly fire stays off.

### Requirements
- **REQ-191 Target choice.** Each frame a creature that is not stalled picks the nearest target by centre-to-centre distance among every whelp that is up and every minion. On a tie, a whelp wins over a minion and the earlier one in each list wins over a later one. With no whelp up and no minion, creatures hold still, as now. Nearest is decided for now. The choice is one pure function of the creature and its possible targets, so a later rule can replace it, such as a creature that prefers a whelp it hurts more (see Open Questions).
- **REQ-192 Engagement.** The engagement rules are unchanged and apply to the chosen target, whichever kind: the creature engages when the target is within the engage range with no wall between, gives up when wedged, and may engage again once the target leaves range.
- **REQ-193 Contact hits.** An unarmed creature touching a minion hits it for its contact damage on its contact cooldown. Touching is two creature-sized boxes overlapping, as for a minion's own hits. The minion takes the raw damage, never below zero, and has no Defence.
- **REQ-194 Weapon hits.** An armed creature attacks a minion target with its weapon from within the weapon's Range with a clear line, on its weapon cooldown, as it attacks a whelp. A melee weapon hits at once and draws the swing arc. A ranged weapon fires a projectile at the minion. The hit is the creature's Attack plus its weapon's Attack bonus, raw. The weapon's status effect does not land on a minion.
- **REQ-195 Projectiles.** An enemy projectile in flight hits the first target it touches along its path, a whelp that is up or a minion, and stops there. A minion is touched at creature size. It flies on past a whelp that is down, as now.
- **REQ-196 HP.** A minion's HP goes down by each hit. A minion at 0 HP crumbles in the same frame, after the frame's hits are all applied, and leaves no body. A hit that leaves more than 0 HP changes nothing else about the minion.
- **REQ-197 Feedback.** A minion shows a small HP bar above it, a track and a fill as a creature's does, and flashes white for a moment when it is hit. The bar fades with the minion over its last seconds.
- **REQ-198 No score.** A minion that falls gives the creature nothing and costs its whelp nothing but the minion. It does not count as a whelp going down, so it never takes part in the group wipe or the Trial's goals, results or timer.
- **REQ-199 Whelps unaffected.** A whelp's own targeting, damage and Defence are as before. A whelp is still hit by every creature that chooses it.
- **REQ-200 Time and limits.** A minion's life and the minion limit are unchanged. A minion lost to a hit frees its place at once, so the whelp can raise another.
- **REQ-201 Pure rules and tests.** The target choice, a minion's damage taken and its defeat are pure functions with no Phaser import, with tests: nearest of whelp and minion, the tie order, no target at all, a hit leaving HP, a hit taking it to 0 and past 0, a projectile's first touch among whelps and minions, a down whelp passed over.

### Edge Cases & Constraints
- **A minion beside a whelp** draws creatures only when it is nearer. A whelp that steps in front of its minions becomes the nearest again.
- **Several creatures on one minion** each hit it on their own cooldowns, and it may fall on the first of them.
- **A creature that kills a minion** picks its next target the next frame, with its engagement as it stands. A creature that had given up stays given up until its target is out of range.
- **A minion that dies the frame its time runs out** crumbles once. Nothing is paid twice.
- **A minion at 0 HP in a frame** is no target for creatures or for other hits that frame, as a creature at 0 HP is passed over by minions.
- **Placeholders:** a blob minion has 3 HP and a blob hits for 1 a second, so it lasts a few seconds under one blob. Every number is for play to tune.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-191, REQ-201 | Tests of the choice: a minion nearer than a whelp is chosen, a whelp nearer is chosen, a tie goes to the whelp, none gives none. In play: a creature between a whelp and a minion goes for the nearer. |
| REQ-192 | In play: a creature engages a minion within range with a clear line and ignores it behind a wall. |
| REQ-193, REQ-196 | Tests of the damage and the defeat. In play: a blob chews a minion down over several seconds. |
| REQ-194, REQ-195 | Tests of the projectile's first touch. In play: a brute swings at a minion, and an arrow from an armed type hits the minion in front of its whelp. |
| REQ-197 | By eye: the bar, the flash, the fade. |
| REQ-198 | A Trial is not wiped by minions falling, and its goal counts, results and timer are as before. |
| REQ-199, REQ-200 | Whelp fights are as before. Raise a fourth minion after one falls. |
| All | `npm test` and `npm run build` pass. |

### Decided
- **Nearest target.** A creature goes for the nearest whelp or minion, so minions screen their whelp.
- **A fallen minion leaves no body.** The dead stay dead once their minion is spent.

### Open Questions
- **Other targeting rules, later.** Some creatures will go for a target they hurt more, such as a weaker whelp, and not the nearest. That needs a notion of what a creature is strong against (a type's weapon, a whelp's Defence or resistances) and is its own PRD. REQ-191 leaves the choice in one place for it.
- **Do minions deserve armour?** A brute minion has no vest here. Keeping its type's armour would make a raised brute the tankiest minion, at the cost of one rule.
- **Should creatures prefer a minion that just hit them?** A simple taunt would stop a creature leaving a minion to chase a whelp, and is out of scope.

### Where to start
Build after [Raise Dead](completed/raise-dead.md), which is on `main`.
- `src/scenes/AcademyScene.ts:1243` (`stepCreatures`): the target is chosen at `:1265` from the whelps that are up by `nearestWhelpIndex` (`src/state/players.ts:58`). Make the choice over whelps and minions in a pure function, and branch on the kind of target below it. The whelp branch stays as it is.
- `src/state/creature.ts:154` (`stepCreature`) takes the target as a point and `:144` (`isInContact`) uses the whelp's size. Add the target's size, or a contact check for a minion, so a minion is touched at creature size. `src/state/minion.ts` (`inContact`) is the model.
- `src/state/enemy-attack.ts:22` (`enemyAttack`) already takes a position, so an armed creature can attack a minion's. `enemyStrike` (`:1288`) takes a whelp: give it a minion branch that damages the minion, with no effect.
- `stepEnemyProjectiles` (`:1320`) builds its targets from the players and maps `hitIndex` back to one: add the minions to that list and map the index back to either.
- `src/state/minion.ts`: a `damageMinion` beside `createMinion`. `src/entities/Minion.ts`: the bar and the flash, modelled on `src/entities/Creature.ts` (`drawBar`, `flash`).
- `stepMinions` (`:970`) and `clearMinionsOf` (`:996`): crumbling at 0 HP goes where the time running out does. `settleDefeats` is where the frame's defeats are settled.
- Tests: new `tests/undead.test.ts` or extend `tests/minion.test.ts`, with `tests/projectile.test.ts` for the pattern of the first touch.
