# PRD: Academy POC 09 — Loot and inventory

Status: completed. 2026-11-29

### Problem
Defeats reward XP but nothing the player can keep or look at. Items are part of the RPG loop, and the POC has no way to hold or view them.

### Goal
A defeated creature drops a fixed item. The player opens a pause menu to see the inventory with each item and its count.

### Users & Roles
- **Player:** collects loot and checks it in the menu.
- **Developer:** has one item definition and one inventory structure to extend.

### Product Fit
Items and inventory are part of the RPG basics in the design brief. The top-left item slot in the reference screenshots is where an equipped item would show; the POC does not build equipment.

### User Journeys Affected
Extends "Loot" and "Open inventory" in the POC overview. This completes the POC loop.

### Scope
**In scope:** one fixed loot item dropped on defeat; the inventory structure (item name and count); the pause menu (menu action toggles it and freezes play); the empty state.
**Out of scope:** equipment, spells, upgrades, item use, saving; a top-left equipped-item slot (later).

### Requirements
- **REQ-26:** A defeated creature adds one fixed loot item to the inventory.
- **REQ-27:** The menu action opens a pause menu that lists each item with its name and count, and freezes movement and combat until closed. Pressing it again closes the menu and resumes play.

### Edge Cases & Constraints
- Empty inventory: the menu shows "No items yet", not a blank panel.
- Menu open during an encounter: the creature and the whelp both pause, and the attack action is ignored until play resumes.
- Stacking: the same item adds to its count, not a new row.

### Acceptance Criteria Per Requirement
- **REQ-26:** Defeat a creature: the inventory gains the loot item, and the count goes up by one with each defeat.
- **REQ-27:** Open the menu: movement stops and the inventory lists the item with its count. Close it: movement resumes. Open it with an empty inventory: "No items yet" shows.

### Open Questions
- Is the drop fixed for this slice? The draft assumes it is. A chance-based drop comes later.
