# PRD: Support magic

Status: draft. 2026-12-02

### Problem
Every skill in the game hurts something. A team has no way to look after each other, and the Mystic clan, which is meant to be mostly support, has only an attack.

### Goal
Two support skills, **Heal** and **Haste**, that a whelp uses on its allies instead of on creatures. Each acts on every whelp inside an area ahead of the caster. The Mystic clan holds both, beside its attack.

### Users & Roles
- **Mystic players:** look after the team and shape a fight.
- **Every player:** can be healed and hasted by a Mystic, in the same game or over the network.
- **Designer (Steve):** adds a support skill, or tunes one, as config.

### Product Fit
Follows [Mystic and Summoner clans](mystic-and-summoner-clans.md), which makes the Mystic and gives it an attack and a shorter skill cooldown, both of which suit casting support often. It adds a third purpose to skills: an attack skill hurts creatures, [Raise Dead](completed/raise-dead.md) makes allies, and a support skill helps the whelps there already. [Skill tree](skill-tree.md) will later make Heal and Haste nodes to unlock.

### User Journeys Affected
Play, and the Stats tab's skill row, which already cycles a clan's skills when it has more than one.

```mermaid
flowchart LR
    pick["Stats tab: Mystic picks Heal or Haste"] --> aim["Hold SKILL, steering the aim"]
    aim --> release["Release at full charge"]
    release --> ring["A ring ahead of the whelp, along its aim"]
    ring --> heal["Heal: whelps in the ring regain HP"]
    ring --> haste["Haste: whelps in the ring move faster for a while"]
```

### Scope
**In scope (the series)**
- A new skill kind, `support`, with an area like Raise Dead's ring and an action to do to the whelps in it.
- **Heal:** restores HP to every living whelp in the area, never past its maximum.
- **Haste:** a power-up that makes every whelp in the area move faster for a time. It is a new status effect, so it is timed, shown on the whelp and cleared when the whelp goes down, like the effects already in the game.
- Both skills in the Mystic's list, so a Mystic chooses between its attack, Heal and Haste on the Stats tab.
- A cue for each, drawn where the area is.

**Out of scope (later work)**
- A second skill button, so a Mystic could carry an attack and a support skill together. There is one SKILL control, and the Stats tab picks which skill it holds.
- Reviving a downed whelp.
- Healing or hasting minions and creatures.
- Other support skills, such as a shield or a cleanse.
- More than one level of strength. Skill tree adds upgrades.

### Design

**Decided**
- Heal and Haste are used as secondary moves, power-ups for allies, and are aimed at an area **just like Raise Dead**: a ring ahead of the whelp along its aim.
- They are chosen on the Stats tab's skill row, the same row that already picks Fireball or Raise Dead for a Cursed whelp. There is no second skill button.
- Heal heals. Haste quickens.

**Proposed**
- **The area** is Raise Dead's ring, with its aim and ring rules: a circle whose centre is a set distance ahead of the whelp along its aim, with a radius. The Mystic's own whelp is inside when it is within the radius of that centre, so a Mystic can heal itself by aiming at its own feet. With a distance of 2 tiles and a radius of 3, the caster is inside by default.
- **Heal** restores a share of each whelp's maximum HP, 40% to start, rounded up, and never above the maximum. A downed whelp is not in the game until it respawns, so it is not healed. A whelp with full HP is not "healed", and a use that heals no one starts no cooldown, as Raise Dead does when it raises nothing.
- **Haste** adds a `haste` kind to the status effects. It multiplies the whelp's movement speed by 1.5 for 8 seconds. Using Haste again on a hasted whelp restarts the timer, as a repeat of any effect does. It stacks with Freeze's slow by multiplying, so a frozen, hasted whelp moves at 0.75.
- **The skill is a pick**, as Fireball and Raise Dead are. The Stats tab's skill row already cycles a clan's skills, so it cycles three for a Mystic once both skills exist.
- **Everything the whelp has stays as it is.** Neither skill changes Attack, Defence or damage.
- **Placeholders for tuning:** Heal charges 1.5 s and cools down 8 s. Haste charges 1 s and cools down 12 s. Both use the Mystic's cooldown attribute.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. It needs the Mystic from Mystic and Summoner clans, slice 01.

| # | PRD | Adds |
|---|---|---|
| 01 | [Heal](completed/support-magic-01-heal.md) | Heal: the `support` skill kind, the ring, healing, the cue, and the skill in the Mystic's list |
| 02 | [Haste](completed/support-magic-02-haste.md) | Haste: the `haste` status effect, its speed rule, the whelp's indicator, and the skill in the Mystic's list |

### Requirements
Provisional IDs, `REQ-SUP-n`, until built.

**Slice 01: Heal**
- **REQ-SUP-1** A new skill kind, `support`, names an action, a ring (a distance ahead and a radius, in tiles) and the usual id, name, charge and cooldown. The skill table's checks fail at startup, naming the skill, for an unknown action or a ring with a radius below zero or a distance below zero.
- **REQ-SUP-2** Using a support skill finds every living whelp whose centre is inside the ring, the caster included, and applies the action to each. Creatures, minions and downed whelps are not affected.
- **REQ-SUP-3** Heal restores a share of each whelp's maximum HP, rounded up and never above the maximum. The share is in the skill's definition.
- **REQ-SUP-4** A use that changes no one, because no whelp is in the ring or all are at full HP, starts no cooldown and shows the nothing-happened cue.
- **REQ-SUP-5** A cue is drawn at the ring when a support skill is used, in a colour of the skill's own, and a whelp that was healed shows a brief flash. The colours are told apart from the effect, clan and join colours.
- **REQ-SUP-6** Heal is in the Mystic's skill list, after its attack. The Stats tab shows a choice for the Mystic and cycles it as it does for Cursed.

**Slice 02: Haste**
- **REQ-SUP-7** Haste is a new kind of status effect in the effects module, with its speed multiplier and duration, checked at startup like the others, and it can be put on a whelp by a support skill with a chance of one.
- **REQ-SUP-8** A hasted whelp's movement speed is multiplied while the effect lasts. It combines with Freeze's slow by multiplying. Attack, aim and skill timing do not change.
- **REQ-SUP-9** Using Haste applies the effect to every living whelp in the ring, the caster included. A repeat restarts the timer and does not stack. The effect ends on its own, and is cleared when the whelp goes down, as the others are.
- **REQ-SUP-10** A hasted whelp shows its effect: a tint or glow in the colour of the effect, as the others do, and the Stats tab lists it while it lasts.
- **REQ-SUP-11** A use that hastes no one starts no cooldown, as for Heal.
- **REQ-SUP-12** Haste is in the Mystic's skill list, after Heal.

**Across the series**
- **REQ-SUP-13** The ring's contents, the heal amount and the haste speed rule are pure functions with tests. The scene only calls them.
- **REQ-SUP-14** A support skill uses the same charge, root and interrupt rules as every skill, so a charge ends when the whelp is hit or a menu opens.

### Edge Cases & Constraints
- **Everyone is in the ring.** All whelps in it are healed or hasted, even in a four-player team. There is no limit on the number.
- **The caster is outside its own ring.** It gets nothing, and the use still counts if another whelp was helped.
- **A whelp respawns after a heal.** The heal does not carry over. A downed whelp has no HP to restore.
- **Poison and Heal.** Heal restores HP now. Poison goes on ticking, and a poisoned whelp can go down after being healed. Heal does not cure effects.
- **Two Mystics.** Each has its own cooldown. Two Haste uses on one whelp only restart the timer.
- **Over the network.** The whelps, the ring and the effect are all in the host's game and its snapshot. A joiner sees the cue and the effect on its screen with no extra work, if the snapshot carries the cue and the effect, as the [Network play](network-play.md) rules require.
- **A pause or freeze** stops the timer, because effects are stepped below the gates.
- **State:** the skill table, the ring, Heal and Haste are plain config and pure functions (stack decision).

### Acceptance Criteria Per Requirement
- **REQ-SUP-1 and 7:** the startup checks reject a bad entry with the skill named.
- **REQ-SUP-2 to 4:** tests for who is in the ring (edge included, caster included, a downed whelp, a minion and a creature excluded), the heal amount with rounding and the cap, and a use that changes no one starting no cooldown.
- **REQ-SUP-5 and 10:** a colour test, and by eye: the cue appears at the ring and a hasted whelp shows its effect.
- **REQ-SUP-6 and 12:** by eye: the Mystic's Stats tab cycles the attack, Heal and Haste.
- **REQ-SUP-8 and 9:** tests for the speed multiplier alone and with freeze, a repeat restarting the timer, and the effect cleared on going down. By eye: a hasted whelp is noticeably faster.
- **REQ-SUP-13 and 14:** `npm test` covers the pure rules, and by eye: being hit ends a charge.

The series is done when two whelps, a Mystic and a Drone, play a Trial: the Drone is hurt and the Mystic heals it, and the Mystic hastes the pair to cross the map faster.

### Open Questions
Settled on 2026-12-02:
- **The area.** Decided: aimed just like Raise Dead's ring.
- **Secondary moves.** Decided: they are the picks on the Stats tab's skill row, as Fireball and Raise Dead are.

Still open:
- **Minions.** Should Heal and Haste help a Summoner's slimes and a Cursed whelp's raised minions? This draft leaves them out.
- **Reviving.** Should a strong Heal bring a downed whelp back? It is out for now.
- **Numbers and colours** are all to tune in playtesting.
