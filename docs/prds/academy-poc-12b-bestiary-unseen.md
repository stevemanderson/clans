# PRD: Academy POC 12b — Bestiary unseen types

Status: draft. 2026-11-29

### Problem
The Bestiary (PRD 12) lists every enemy type with its full stats from the start. A player who has never met a creature can read its numbers before any fight, so the bestiary gives away what the game has not yet shown.

### Goal
An enemy type shows as "???" in the Bestiary until the whelp has defeated one of that type. Once defeated, the type shows its name and stats, as PRD 12 describes.

### Users & Roles
- **Player:** sees only the enemies they have met, and reads their stats after a defeat.
- **Developer:** adds an enemy type to the config table and gets the "???" rule with no extra code.

### Product Fit
The bestiary is a record of what the whelp has met, not a list of everything in the game. This matters once there is more than one enemy, since later clans' creatures should appear as the player finds them.

### User Journeys Affected
Extends "Open inventory" in the POC overview: the Bestiary tab (PRD 12) now depends on what the player has defeated.

### Scope
**In scope:** a record of which enemy types the whelp has defeated, kept in game state for the current session; the Bestiary shows "???" for each type not yet in the record; a defeat adds its type to the record.
**Out of scope:** saving the record between sessions (the save format is not decided yet); unlocking by any means other than defeat; showing a partial entry (such as the name alone); any change to the blob's numbers or to the Bestiary's read-only rule (PRD 12, REQ-39).

### Requirements
- **REQ-49:** The game records each enemy type the whelp has defeated. The record lasts for the session: it is kept through the whelp's respawn, and it starts empty when the game starts.
- **REQ-50:** The Bestiary shows an unseen type as "???" in place of its name and every stat. A seen type shows its name, Max HP, contact damage and speed as PRD 12 describes.
- **REQ-51:** A defeat adds the creature's type to the record on the frame the defeat is counted, in the same place as the XP and loot grant (PRD 07, PRD 08, PRD 09). A second defeat of the same type changes nothing.

### Edge Cases & Constraints
- The record is kept by type id, not by name, so a renamed type stays seen if its id is kept.
- A type with no defeats shows "???" even when it is the only type in the table.
- The record is read-only to the Bestiary: viewing an entry never marks it seen.
- The "???" text uses the same column layout as a seen entry, so the tab's height does not change when a type is revealed.
- Resolves the open question in PRD 12: unseen types do not show.

### Acceptance Criteria Per Requirement
- **REQ-49:** Start a new game: the record is empty. Defeat a blob, respawn the whelp: the record still holds the blob.
- **REQ-50:** Open the Bestiary before any defeat: one entry reads "???" with no name or stats. After a blob defeat: the entry shows Blob, Max HP 6, contact damage 1, speed 20 roam / 40 chase.
- **REQ-51:** Defeat one blob: the blob is seen, and the XP and loot grant happen once, as before. Defeat a second blob: nothing else changes.

### Open Questions
- Should the record survive a reload, once a save format exists? This PRD keeps it for the session only.
- Should "???" show the type's name but not its stats? The draft hides both, so an unseen type reveals nothing.
