# PRD: Monster abilities 02: The eight monsters

Status: draft. 2026-12-02

### Problem
The game has two enemy types, Blob and Brute. The designer has drawn eight monsters, Drupal, Chack, Gaul, Floss, Crackle, Vazeen, Dexin and Tolpead, that are not in the game.

### Goal
All eight monsters are enemy types with stats, a placeholder look and, where the designer chose one, a reactive ability. They appear in the Bestiary and in at least one Trial each. Builds on [Monster abilities 01](completed/monster-abilities-01-reactive-abilities.md); build that first.

### Users & Roles
Players fighting enemies; the designer tuning them.

### Product Fit
More enemy variety, each with a distinct silhouette and way of fighting back.

### User Journeys Affected
The Bestiary lists eight more types. Trials spawn them.

### Scope
In scope: eight table entries, a distinct placeholder colour for each, abilities from slice 01 on the ones below, Bestiary entries, and placing them in the existing Trials. Out of scope: sprites from the designer's drawings (the game draws creatures as placeholder shapes, and importing art is its own PRD), Crackle's second pose, new AI, and loot tables.

### Requirements
- REQ-MA-10: Add one `ENEMY_TYPES` entry for each of Drupal, Chack, Gaul, Floss, Crackle, Vazeen, Dexin and Tolpead, with the Bestiary name as drawn, placeholder stats and a placeholder colour. Each colour is far enough from the others, the whelp clan colours and the effect tints that the existing colour-distance tests pass.
- REQ-MA-11: Abilities, as the designer's drawings suggest and to confirm: Drupal has Prismatic (freeze), Chack has Counteract, Vazeen has Counteract, Tolpead has Recoil, Crackle has Recoil. Gaul, Floss and Dexin have none yet.
- REQ-MA-12: Each of the eight appears in at least one existing Trial map, mixed with Blobs, so none is unreachable. The numbers per Trial are placeholders.
- REQ-MA-13: Behaviour is the existing creature behaviour (roam, engage, contact damage). An armed type uses an existing weapon. No type gets new AI here.
- REQ-MA-14: The Bestiary lists all ten types in table order, "???" until seen, and the existing bestiary tests pass with the larger table.

### Edge Cases & Constraints
- Stats are placeholders and are tuned in playtesting. They must still validate: positive HP and speeds, an existing weapon and armour.
- A Trial's goal or boss that counts a type is unchanged.
- The table has two entries now. Tests that name the count must change.

### Acceptance Criteria Per Requirement
- REQ-MA-10: `validateEnemyTypes` passes and a colour test covers all ten types.
- REQ-MA-11: a test reads each type's `reactive` list.
- REQ-MA-12: a test fails if a type is in no Trial map.
- REQ-MA-13: no new creature behaviour code in the diff.
- REQ-MA-14: bestiary test with ten types, seen and unseen.

### Open Questions
- Ability assignments in REQ-MA-11 are guesses from the drawings. Which monster should have which?
- What role is each monster: common enemy, tough, ranged, or a Trial boss? This sets the stats.
- Crackle's two poses (belly down with the shell up, standing with the underside showing): a later PRD could make them two states.
- Floss, Gaul and Dexin have no ability yet. Give them one from the Monster Abilities sheet when more are drawn?

### Where to start
- `src/config/enemy-types.ts:30` `ENEMY_TYPES`: add the entries after `brute`, which shows `color`, `weapon` and `armour`.
- `src/state/enemy-types.ts:18` `validateEnemyTypes` and `tests/bestiary.test.ts`, `tests/creature.test.ts` for the count.
- The colour-distance test is in `tests/skill.test.ts` (the Mystic colour test); copy it for creature colours.
- `src/config/trials.ts:129` the `blobs()` and `brutes()` spawn helpers: add one per new type, then use them in the Trial maps.
- `src/config/creature.ts:81` spawn entries use `{ col, row, type }`.
