# PRD: Academy POC

Status: draft. 2026-11-29

### Problem
There is no playable slice of Clans, so the core idea (a whelp growing through training and battle in a top-down world) can't be tested. This POC proves the loop: explore, fight, gain experience, grow, carry items.

### Goal
A player opens the game in the Academy, fights one wild creature, reaches level 3 on their whelp, and opens an inventory holding a looted item, in a browser on desktop or on a phone with a controller. The loop should be playable start to finish in under 10 minutes with no bug that blocks it.

### Users & Roles
- **Player:** one person in the browser, with keyboard or a gamepad.
- **Designer (Steve) and playtesters:** need a build they can run to judge the feel of movement, combat and growth.

### Product Fit
The project has no product-goals document yet, so these are assumptions drawn from the design brief:
- A top-down, free-roaming, secretive-mana-style RPG with pixel art, where the whelp grows through stages and clan territories.
- This POC covers only the first territory (the neutral Academy), one whelp and one battle loop. It sets up the mechanics later territories depend on without building them.

### User Journeys Affected
No journeys are defined yet. This creates the first one, **Academy: first encounter**, as a new journey rather than a change to an existing step.

```mermaid
flowchart LR
    boot[Open game] --> academy[Academy, neutral territory]
    academy --> explore[Move around the training ground]
    explore --> encounter[Wild creature engages]
    encounter --> fight[Attack until it falls]
    fight --> reward[XP and loot]
    reward --> grow{Level up?}
    grow -- yes, below cap --> explore
    grow -- at level 3 --> inventory[Open inventory]
    fight -- whelp falls --> respawn[Back to the Academy gate]
    respawn --> explore
```

### Scope
**In scope:** a browser build opened to one Academy scene; one whelp; a bounded training ground with obstacles; one wild creature; attack and defeat; XP and levels capped at 3; one fixed loot drop; a pause menu with an inventory; a HUD with the whelp's status.

**Out of scope (later slices):** other clans and territories; growth stages beyond Whelp; a party of several whelps; same-screen multiplayer; spells, equipment and upgrades; story, quests and dialogue; the coliseum; save and load (state lives in memory, so reloading resets it); audio; Android and Switch packaging; a real art pipeline.

### Build Sequence
Each PRD is built, verified and merged before the next one starts. Each ends with a working build, so the game is playable at every step.

| # | PRD | Adds |
|---|---|---|
| 01 | [Boot and blank map](completed/academy-poc-01-boot-blank-map.md) | Game loads into an empty, bounded map |
| 02 | [Player and placeholder whelp](completed/academy-poc-02-player-placeholder-sprite.md) | One whelp sprite on the map, with stats |
| 03 | [Player movement and input](completed/academy-poc-03-player-movement.md) | Eight-way movement, keyboard and gamepad |
| 04 | [HUD](completed/academy-poc-04-hud.md) | Status display: HP, level, XP |
| 05 | [Training ground obstacles](completed/academy-poc-05-training-ground-obstacles.md) | Obstacles the whelp collides with |
| 06 | [Wild creature](completed/academy-poc-06-wild-creature.md) | Roaming creature that engages and deals damage |
| 07 | [Attack, defeat and respawn](completed/academy-poc-07-attack-defeat-respawn.md) | Attacking, creature defeat, whelp respawn |
| 08 | [XP and levels](completed/academy-poc-08-xp-levels.md) | XP from defeats, levels 1 to 3 |
| 09 | [Loot and inventory](completed/academy-poc-09-loot-inventory.md) | Loot drop and the pause-menu inventory |

### Requirements
Carried by the nine PRDs above. Requirement IDs run through the series (REQ-1 to REQ-27) so each is unique.

### Edge Cases & Constraints
- Browser with WebGL or Canvas. No server, no login, no network calls at runtime.
- Target 60 fps on a mid-range laptop with the whelp and one creature on screen.
- Every action is reachable from the keyboard alone; the gamepad is an addition.

### Acceptance Criteria Per Requirement
Done when PRD 09 is merged and the loop in the Goal can be played from a fresh page load. Each child PRD's criteria apply to its own requirements.

### Open Questions
- **Names:** stage names are placeholders. The design document has the real names; they replace these before any player-facing build.
- **Design document:** not yet shared. Any conflict with these PRDs should be resolved before the build starts.
- **Stats and tuning:** HP, damage, XP and thresholds are placeholders for playtesting.
