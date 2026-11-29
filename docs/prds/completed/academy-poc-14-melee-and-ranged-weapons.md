# PRD: Academy POC 14 — Melee and ranged weapons

Status: completed. 2026-11-29

### Problem
Every attack is the same short swing. The whelp has no way to hit at range, so creatures that keep their distance cannot be attacked, and there is no choice in how to fight.

### Goal
The whelp has two weapons: a melee weapon, the claw, which swings at close range, and a ranged weapon, spit, which fires a projectile along the aim. The player chooses the weapon on the Stats tab (PRD 11).

### Users & Roles
- **Player:** picks a melee or ranged weapon and fights with it.
- **Developer:** adds a weapon by adding one config entry.

### Product Fit
Weapons are the first real choice in combat. They use the stats from PRD 11 and the aim from PRD 13.

### User Journeys Affected
Extends "Attack" and "Level up?" in the POC overview. The Stats tab gains a weapon row.

### Scope
**In scope:** a weapon table in config with two weapons (claw, melee; spit, ranged); the claw as an aimed melee swing; spit as a projectile that flies along the aim and stops at the first creature or obstacle; a weapon row on the Stats tab; damage from the Attack stat plus the weapon's damage modifier.
**Out of scope:** weapons earned in play or from loot; more than two weapons; ammo; weapon art and projectile art beyond a placeholder; equipment slots other than the weapon.

### Requirements
- **REQ-44:** The weapons are defined in one config table, each with a name, kind (melee or ranged), reach, cooldown and damage modifier. The claw and spit are the two entries.
- **REQ-45:** The claw is a melee weapon. It hits the nearest living creature within its reach and inside the aim cone (PRD 13), as the attack does now.
- **REQ-46:** Spit is a ranged weapon. Each attack fires one projectile that travels along the aim, at the projectile speed in config, up to the weapon's reach. It hits the first creature it touches and is removed. It is also removed on touching an obstacle, and at the end of its reach.
- **REQ-47:** The Stats tab has a Weapon row. Confirming on it cycles to the next weapon. Both weapons are available from the start.
- **REQ-48:** Each attack deals the Attack stat plus the weapon's damage modifier, and waits the weapon's cooldown before the next.

### Edge Cases & Constraints
- A projectile that reaches a creature already defeated passes it: a defeated creature is off the map and cannot be hit.
- Projectiles are cleared when the whelp is defeated and respawns (PRD 07), so none linger after a respawn.
- Changing weapon clears no cooldown: the next attack waits for the previous weapon's cooldown to run out.
- Projectiles freeze while the pause menu is open (PRD 09), and resume when it closes.
- A projectile that would leave the map is removed at the map edge.

### Acceptance Criteria Per Requirement
- **REQ-44:** The weapon table holds the claw and spit, with each field set. A weapon with an unknown kind fails at startup, not in play.
- **REQ-45:** With the claw, aim at a creature in reach and attack: it takes damage. Aim at one out of reach: nothing happens and the cooldown starts.
- **REQ-46:** With spit, aim at a creature in the open and attack: a projectile flies and damages the first creature it hits, then disappears. Aim at a wall: the projectile stops at the wall.
- **REQ-47:** Open the Stats tab, confirm on Weapon: the row changes from claw to spit. Confirm again: it changes back.
- **REQ-48:** With Attack 2 and spit's modifier at 0, a spit hit deals 2. Attacking again before the cooldown ends does nothing.

### Open Questions
- Are both weapons available from the start, or should spit be earned? The draft has both from the start, so the player can test each.
- Damage modifiers are placeholders, set to 0 for both weapons. The weapons then differ only by reach, cooldown and shape. Tune this in playtesting.
