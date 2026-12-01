# PRD: Academy POC 12 — Bestiary

Status: completed. 2026-11-29

### Problem
Enemy numbers live only in code, so the player cannot look up what a creature does. Creatures are also not defined as types, so a second enemy kind would mean copying constants.

### Goal
Each enemy has a type with its stats in one config table. The pause menu has a Bestiary tab (PRD 10) that lists each type with those stats.

### Users & Roles
- **Player:** looks up an enemy's stats before or after a fight.
- **Developer:** adds an enemy type by adding one config entry.

### Product Fit
The bestiary is where the game's other creatures will be listed. For now the only enemy is the blob, and the other clans are not yet in the game.

### User Journeys Affected
Extends "Open inventory" in the POC overview: the pause menu gains a Bestiary tab.

### Scope
**In scope:** an enemy type table in config with one type, the blob; creatures reference a type; the Bestiary tab, read-only, listing each type's name, Max HP, contact damage and speed.
**Out of scope:** the tab row and switching (PRD 10); enemy types beyond the blob; unlocking entries by defeat; stats shown on the creature in the world; any change to the blob's numbers.

### Requirements
- **REQ-37:** Every enemy type has a name, Max HP, contact damage and speed in one config table. The blob is the only type now, with its current values.
- **REQ-38:** Each creature spawn names its type. The creature takes its stats from that type.
- **REQ-39:** The pause menu has a Bestiary tab. It lists each enemy type with its name, Max HP, contact damage and speed. It is read-only: confirm does nothing on it.

### Edge Cases & Constraints
- A spawn that names no known type fails at startup, not as a creature with missing stats.
- Speed is shown as two numbers, roam speed and chase speed, because the blob has both.
- The Bestiary tab comes after Inventory in the tab order (PRD 10).
- Stats in the table are read from config only; the page never edits them.

### Acceptance Criteria Per Requirement
- **REQ-37:** The type table holds one entry, Blob, with Max HP 6, contact damage 1, roam speed 20 and chase speed 40.
- **REQ-38:** Add a spawn with an unknown type name: the game fails at startup with a message naming the type. With a known type, the creature's HP and speed match the type.
- **REQ-39:** Open the Bestiary tab: one entry, Blob, with the four stats above. Confirm changes nothing.

### Open Questions
- Should unseen enemy types show as "???" until the player has defeated one? Resolved by [PRD 12b](academy-poc-12b-bestiary-unseen.md): yes, until the group has defeated one.
