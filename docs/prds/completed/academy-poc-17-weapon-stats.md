# PRD: Academy POC 17 — Weapon stats and range

Status: completed. 2026-11-29

### Problem
Equipment (PRD 16) puts weapons on the whelp, but a weapon does nothing beyond its kind. The sword, bow and pike all hit for the same damage and reach, so choosing one has no effect on how the whelp fights. The whelp's Attack stat (PRD 11) also ignores what it holds.

### Goal
Each equipable weapon adds stats to the whelp: Attack adds to its damage, and Range sets how far its attacks reach. The sword, bow and pike each have their own values. Equipping a weapon changes the whelp's Attack and Range at once, and the Stats tab shows the result.

### Users & Roles
- **Player:** picks a weapon for its damage and reach, and sees how it changes the whelp's totals.
- **Developer:** sets a weapon's Attack and Range in one config table, and adds a weapon by adding one entry.

### Product Fit
Weapons only matter to play once they change the numbers. This makes the bag's choice a real one: a bow trades damage for reach, a sword does the reverse, and a pike sits between them. Armour (head, body, legs, feet) will follow in a separate PRD and will use the same stat-bonus rule.

### User Journeys Affected
Extends "Equip" and "Attack" in the POC overview (PRD 16). Equipping now changes the whelp's totals, and an attack's damage and reach come from those totals.

### Scope
**In scope:** a Range stat on the whelp; Attack and Range bonuses on equipable items; the pike as a third weapon; the Stats tab showing totals with the gear bonus; the bag submenu showing an item's bonuses; combat reading damage and reach from the whelp's totals.
**Out of scope:** armour and its stats (its own PRD); spending stat points on Range; gear bonuses other than Attack and Range; weapon art, sprites or sound; item durability; changing PRD 16's bag, slots or loadout beyond the pike.

### Requirements
- **REQ-65:** Each equipable item has an Attack bonus and a Range value in its config entry, alongside its slot and kind. The sword, bow and pike are the three weapon entries. The pike is melee, with its slot two-handed.
- **REQ-66:** The whelp has a Range stat. Its base value is 0, and no points can be spent on it. Its Range total is the Range of the equipped weapon. Its Attack total is the base Attack (PRD 11) plus the Attack bonus of the equipped weapon.
- **REQ-67:** The sword has Attack 5 and Range 2. The bow has Attack 3 and Range 10. The pike has Attack 4 and Range 6. A melee weapon swings, and a ranged weapon fires a projectile, as PRD 14 defines.
- **REQ-68:** Each attack deals the whelp's Attack total. This replaces the weapon's damage modifier from PRD 14 REQ-48. The weapon's cooldown still applies, read from its config entry.
- **REQ-69:** A melee attack hits the nearest living creature within the Range total and inside the aim cone (PRD 14 REQ-45). A ranged attack fires a projectile that flies up to the Range total (PRD 14 REQ-46).
- **REQ-70:** The Stats tab shows the Attack total and the Range total. The Attack total shows the gear bonus in brackets, for example `Attack 5 (+3)`. Range shows the bonus the same way, and has no points to spend. The Stats tab's Max HP, Attack and Defence rows keep their points from PRD 11.
- **REQ-71:** The bag submenu for an equipable item lists the item's Attack and Range beside Equip (PRD 16 REQ-58).
- **REQ-72:** Equipping or swapping a weapon changes the totals when the pause menu closes, as with every equipment change (PRD 16). The new totals apply from the next attack.
- **REQ-73:** The starting loadout is unchanged (PRD 16 REQ-61): the bow is equipped and the sword is in the bag. The whelp starts with an Attack total of 5 (base 2, plus the bow's 3) and a Range total of 10.

### Edge Cases & Constraints
- **Base Range is 0:** the whelp has no reach of its own, so Range comes only from its weapon. A weapon with a Range of 0 is an error at startup.
- **Attack from points:** spending a point on Attack (PRD 11 REQ-34) raises the base, and the total rises by the same amount. Gear bonuses are added on top, not replaced.
- **Changing weapon clears no cooldown:** as PRD 14 states, the next attack waits for the previous weapon's cooldown.
- **Projectiles are unchanged:** the bow's projectile follows PRD 14 REQ-46 with its speed and Range from config.
- **Defeated creatures:** an attack's reach and aim are unchanged by Attack and Range totals. A creature already defeated is never hit (PRD 14).
- **Config validation:** a weapon missing an Attack or Range fails at startup, not in play (PRD 11 REQ-32).

### Acceptance Criteria Per Requirement
- **REQ-65:** The weapon table lists the sword, bow and pike with each field set. Remove the pike's Range: the game fails at startup.
- **REQ-66:** Open the Stats tab on a new game: Range shows 0 with no points to spend. Equip the sword: Range rises to 2 and Attack to base plus 5.
- **REQ-67:** Check the table against the three values. Attack with the pike: a melee swing reaches 6 along the aim.
- **REQ-68:** With the bow equipped and Attack base 2, a projectile hit deals 5. Equip the sword and attack a creature in reach: the damage is 2 + 5 = 7.
- **REQ-69:** Aim the bow at a creature 8 tiles away: the projectile reaches it. Aim the sword at the same creature: nothing happens. Aim the pike at a creature 5 tiles away: it is hit.
- **REQ-70:** With the bow equipped, the Stats tab shows Attack 5 (+3) and Range 10 (+10). Spend one Attack point: Attack shows 6 (+3).
- **REQ-71:** Open the submenu for the sword: it shows Attack +5, Range 2 and Equip.
- **REQ-72:** Equip the pike while the pause menu is open: the totals on the Stats tab do not change until the menu closes. Attack after closing: the new totals apply.
- **REQ-73:** Start a new game: Attack shows 5 (+3), Range shows 10 (+10).

### Open Questions
- **Cooldowns:** not set in this draft. Each weapon's cooldown is a placeholder, set to the same value for all three until playtesting.
- **Pike hands:** the draft makes the pike two-handed, like the bow, so it fills both hands. Confirm, or make it one-handed.
- **Stat points on Range:** the draft gives Range no points. If the player should be able to spend points on Range later, that is a change to PRD 11.
- **Bonus labels:** the Stats tab shows totals with the gear bonus in brackets. A different layout, such as separate rows for base and gear, is possible.
