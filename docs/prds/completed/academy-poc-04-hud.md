# PRD: Academy POC 04 — HUD

Status: completed. 2026-11-29

### Problem
The player can't see the whelp's HP, level or XP. Without a HUD, every later mechanic (combat, growth, loot) is invisible to the player.

### Goal
A HUD shows the whelp's HP, level and XP, placed in the style of the reference games and updated on every change.

### Users & Roles
- **Player:** reads their whelp's status at a glance.
- **Developer:** has one place to add future readouts.

### Product Fit
The HUD style comes from the two reference screenshots (see [Visual and HUD references](../../../references/documents/visual-references.md)): a bottom strip with the whelp's portrait and bars, and a compact top status area.

### User Journeys Affected
Extends "Open game, arrive in the Academy": the player now sees their status on arrival.

### Scope
**In scope:** a bottom status strip with a portrait slot, HP bar with numbers, level and an XP bar; fixed to the screen, not the world; scales with the viewport.
**Out of scope:** the top status area for items and currency (later, with PRD 09); any values beyond HP, level and XP.

### Requirements
- **REQ-12:** A bottom status strip shows the whelp's portrait slot, HP as a bar and as numbers, the level, and an XP bar.
- **REQ-13:** The HUD reads its values from the whelp's state, and updates the same frame as any change.
- **REQ-14:** The HUD stays fixed to the screen and scales with the viewport, so it never covers the whelp when the map is in view.

### Edge Cases & Constraints
- Values at zero (HP 0, XP 0) show clearly as empty bars, not as missing.
- At small phone sizes, the strip keeps its layout and text stays readable.
- A placeholder portrait (a coloured square) is acceptable.

### Acceptance Criteria Per Requirement
- **REQ-12:** On load, the strip shows full HP numbers, "Lv 1" and an empty XP bar.
- **REQ-13:** Change HP or XP in state (debug or test): the HUD changes in the same frame.
- **REQ-14:** Move the whelp to the screen edge and resize the window: the HUD stays fixed and the whelp is never hidden behind it.

### Open Questions
- Is the bottom strip sized from the reference, or is a simpler bar enough for the POC? The draft assumes the strip.
