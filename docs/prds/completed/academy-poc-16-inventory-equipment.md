# PRD: Academy POC 16 — Inventory and equipment

Status: completed. 2026-11-29

### Problem
The pause menu lists items as text, and the whelp's weapons are picked on the Stats tab (PRD 14). Nothing the player carries can be equipped, and the whelp has no body to dress. Loot and the weapon choice both need one place to live.

### Goal
Pressing the menu action opens a status screen on the Inventory tab. The left side is a 6x6 bag. The right side shows the whelp with five equipment slots: head, hands (weapon and off-hand), chest, legs and feet. Selecting a bag item opens a submenu with that item type's options. A piece of equipment is equipped from the bag. The whelp starts with a sword in the bag and a bow equipped in both hands, replacing the claw and spit.

### Users & Roles
- **Player:** looks at the bag and the whelp, and equips a weapon from the bag.
- **Developer:** adds an item by adding one item definition with its type and slot, and adds a slot by adding one entry to the slot list.

### Product Fit
Equipment is the next RPG basic after loot (PRD 09) and the weapon choice (PRD 14). Moving the weapon choice into the bag gives it a visible place on the whelp. The HUD references (`references/documents/visual-references.md`) already put the equipped item in a corner of the screen; this puts the whole equipment set on the status screen instead.

### User Journeys Affected
Extends "Open inventory" in the POC overview, and adds "Equip" as a new step after it. The Stats tab loses its Weapon row (see REQ-62), so "Choose a weapon" moves from the Stats tab to the bag.

```mermaid
flowchart TD
    A[Press menu action] --> B[Status screen opens on Inventory]
    B --> C[Select a bag item]
    C --> D{Item has a slot?}
    D -- yes --> E[Submenu: Equip]
    D -- no --> F[Submenu: no options yet]
    E --> G[Confirm Equip]
    G --> H[Item moves to its slot; any item it displaces goes to the bag]
    E --> I[Cancel closes the submenu]
    F --> I
```

### Scope
**In scope:** the status screen layout on the Inventory tab; a 6x6 bag grid; five equipment slots with the hands row as one wide slot for a two-handed weapon; item types with their slot and options; the submenu for a selected bag item with Equip; a start loadout of a sword in the bag and a bow equipped; removing the claw, spit and the Stats tab Weapon row; a loot item left on the map when the bag is full (REQ-64).

**Out of scope:** shields and any off-hand item; helmets, armour, leg armour and boots (their slots are shown and empty, with no items yet); equipment stat bonuses; item use, drop and sell; sorting, dragging and multi-cell items; item art (placeholders only); changing the loot drop beyond the full-bag case in REQ-64 (PRD 09 REQ-26 otherwise stands).

### Requirements
- **REQ-55:** The menu action opens the pause menu on the Inventory tab. The page shows the bag on the left and the whelp's equipment on the right. The bag is a 6x6 grid of 36 cells. Every item takes one cell. A stackable item shows its count beside it and holds up to 100 per cell. Equipables take one cell each and never stack.
- **REQ-56:** Each item has an item type. The type defines its slot (or none) and its submenu options. An item with a slot is equipable. This slice has two equipable types: the sword (weapon, one hand) and the bow (weapon, two hands). The whelp's loot item (whelp scale) has no slot and no options yet.
- **REQ-57:** The equipment slots are head, weapon, off-hand, chest, legs and feet. The weapon and off-hand slots form one hands row. A two-handed weapon fills both hands. Slots for head, chest, legs and feet hold nothing in this slice, and each shows "empty".
- **REQ-58:** Confirming on a bag item, or clicking it, opens a submenu next to that item. The submenu lists the options of the item's type. An equipable item lists Equip. An item with no slot lists no options, and the submenu says so. An empty cell opens nothing.
- **REQ-59:** Equip moves the item from the bag into its slot. If the slot already holds an item, that item goes back to the bag, in the cell the new item left (swap). A two-handed weapon equips into both hands. Equipping a one-handed weapon while a two-handed weapon is equipped also swaps the two-handed weapon back to the bag.
- **REQ-60:** Cancel (B on a controller, or the cancel key) closes the submenu, and the grid keeps the same item selected. The submenu never changes anything on its own. With no submenu open, cancel closes the whole pause menu and resumes play.
- **REQ-61:** A new whelp starts with the bow equipped in both hands and the sword in the bag. The sword's cell does not matter. The claw and spit are removed from the starting loadout.
- **REQ-62:** The Stats tab loses its Weapon row. The whelp attacks with the weapon equipped in its hands, using that weapon's kind, reach, cooldown and damage modifier (PRD 14 REQ-45 to REQ-48, now read from the equipped weapon). This supersedes PRD 14 REQ-47.
- **REQ-63:** The weapon table holds the sword (melee) and the bow (ranged). The bow uses the ranged rules of PRD 14 REQ-46, with its projectile speed and reach in config. The claw and spit entries are removed from the table.
- **REQ-64:** A defeated creature drops its loot (PRD 09 REQ-26) into the bag. A drop of an item already in the bag joins that item's cell, if the cell holds fewer than 100, and needs no free cell. Otherwise, if the bag has no free cell, the drop stays on the map where the creature was defeated, as an item the whelp can pick up. The whelp picks it up by walking onto it once a cell is free. A dropped item on the map does not block movement.

### Edge Cases & Constraints
- **Empty bag cell:** confirm on an empty cell does nothing, and the submenu does not open.
- **Full bag on a defeat:** the loot stays on the map (REQ-64). It never disappears.
- **Equip always fits:** a swap sends the displaced item to the cell the new item left, so Equip never needs a free cell.
- **Input:** every action works with a controller, the keyboard and the mouse (PRD 10). Up, down, left and right move the selection through the bag cells, and the equipment slots are reached the same way.
- **Pause:** the menu freezes play as it does now (PRD 09 REQ-27). Equipment changes take effect when the menu closes, not mid-attack.
- **Respawn:** equipped items stay equipped through a respawn (PRD 07). Nothing is lost on defeat.
- **Text size:** the status screen fits the screen at the same minimum font size as the other pages (PRD 10).

### Acceptance Criteria Per Requirement
- **REQ-55:** Press the menu action: the status screen opens on Inventory with a 6x6 bag on the left and the whelp's slots on the right. Put whelp scale in the bag twice: its cell shows the count. Add past 100: the extra goes to a new cell.
- **REQ-56:** Select the sword: its submenu lists Equip. Select the whelp scale: its submenu lists no options and says so.
- **REQ-57:** The screen shows five slot boxes around the whelp (head, hands, chest, legs, feet), with the hands row split into weapon and off-hand. Head, chest, legs and feet each say "empty". Equip the bow: it fills both hands.
- **REQ-58:** Confirm on the sword: the submenu opens beside it with Equip. Confirm on an empty cell: nothing opens.
- **REQ-59:** With the bow equipped, equip the sword: the bow returns to the bag and the sword is in the weapon slot. Equip the bow again: the sword returns to the bag, and the bow fills both hands. Check the displaced item lands in the cell the new item left.
- **REQ-60:** Open the submenu, press cancel: the submenu closes, the sword is still selected, and nothing has moved. Press cancel again on the grid: the pause menu closes and play resumes.
- **REQ-61:** Start a new whelp: the bow is in both hands, the sword is in the bag, and no claw or spit appears anywhere.
- **REQ-62:** The Stats tab shows no Weapon row. Attack with the bow: a projectile flies (PRD 14 REQ-46). Equip the sword and attack: the attack is a melee swing (PRD 14 REQ-45).
- **REQ-63:** The weapon table lists the sword and the bow with each field set. Start the game with a weapon entry of an unknown kind: it fails at startup (PRD 14 REQ-44).
- **REQ-64:** Fill the bag with other items, then defeat a creature: the loot lies on the map where it fell. Free a cell, walk onto the loot: it goes into the bag. A drop of whelp scale, with whelp scale already in the bag under 100, joins its cell even when the bag is otherwise full. A stack already at 100 needs a free cell.

### Open Questions
- **Resolved: equip swap (REQ-59).** Equip on the sword sends the bow back to the bag.
- **Resolved: sword start (REQ-61).** The sword starts in the bag, and its cell does not matter.
- **Resolved: full bag (REQ-64).** The loot stays on the map where the creature fell. Still to confirm: the whelp picks it up by walking onto it, not by a button press.
- **Resolved: item size (REQ-55).** Every item takes one cell. Stackables hold up to 100 per cell, and equipables take one cell each.
- **Resolved: whelp scale in the bag (REQ-55).** It is a stack in a cell with a count, up to 100.
- **Resolved: cancel on the grid (REQ-60).** With no submenu open, cancel closes the pause menu. Today cancel does nothing at the menu level, so this is a change to PRD 09 and PRD 10 behaviour; the menu action (Start, Esc or I) still closes it too.
