# PRD: Academy POC 12b — Bestiary unseen types

Status: completed. 2026-12-01

### Problem
The Bestiary (PRD 12) lists every enemy type with its full stats from the start. A player who has never met a creature can read its numbers before any fight, so the bestiary gives away what the game has not yet shown.

### Goal
An enemy type shows as "???" in the Bestiary until the group has defeated one of that type. Once defeated, the type shows its name and stats, as PRD 12 describes.

### Users & Roles
- **Players:** see only the enemies the group has met, and read their stats after a defeat. The record is shared, so every player sees the same Bestiary whoever landed the blow.
- **Developer:** adds an enemy type to the config table and gets the "???" rule with no extra code.

### Product Fit
The bestiary is a record of what the group has met, not a list of everything in the game. With the blob and the brute already in the table, it matters now, and later clans' creatures should appear as the player finds them.

### User Journeys Affected
Extends "Open inventory" in the POC overview: the Bestiary tab (PRD 12) now depends on what the group has defeated.

### Scope
**In scope:** one record, shared by the group, of which enemy types any whelp has defeated, kept in memory for the current session and carried between the Academy and each Trial; the Bestiary shows "???" for each type not yet in the record; a defeat adds its type to the record.
**Out of scope:** a record for each player; saving the record between sessions (the save format is not decided yet); unlocking by any means other than defeat; showing a partial entry (such as the name alone); any change to the blob's numbers or to the Bestiary's read-only rule (PRD 12, REQ-39).

### Requirements
- **REQ-99:** The game records each enemy type the group has defeated. There is one record for the whole group, not one per player. The record lasts for the session: it is kept through a whelp's respawn and through each move between the Academy and a Trial, and it starts empty when the game starts.
- **REQ-100:** The Bestiary shows an unseen type as "???" in place of its name and every stat. A seen type shows its name, Max HP, contact damage and speed as PRD 12 describes.
- **REQ-101:** A defeat adds the creature's type to the record on the frame the defeat is counted, in the same place as the XP and loot grant (PRD 07, PRD 08, PRD 09), whichever whelp landed the blow. A second defeat of the same type changes nothing.

### Edge Cases & Constraints
- **Shared by the group** (decided 2026-12-01): any whelp's defeat reveals the type for every player, like the group's completed Trials (Academy and Trials 10). No player is left with "???" because a teammate always landed the last hit.
- The record is kept by type id, not by name, so a renamed type stays seen if its id is kept.
- A type with no defeats shows "???" even when it is the only type in the table.
- The record is read-only to the Bestiary: viewing an entry never marks it seen.
- The "???" text uses the same column layout as a seen entry, so the tab's height does not change when a type is revealed.
- Resolves the open question in PRD 12: unseen types do not show.

### Acceptance Criteria Per Requirement
- **REQ-99:** Start a new game: the record is empty. Defeat a blob, respawn the whelp: the record still holds the blob. Go into a Trial and back to the Academy: it still holds the blob. Another player opens the Bestiary: the blob shows for them too.
- **REQ-100:** Open the Bestiary before any defeat: each entry (the blob and the brute) reads "???" with no name or stats. After a blob defeat: the blob's entry shows Blob, Max HP 6, contact damage 1, speed 20 roam / 40 chase, and the brute's still reads "???".
- **REQ-101:** Defeat one blob: the blob is seen, and the XP and loot grant happen once, as before. Defeat a second blob: nothing else changes.

### Open Questions
- Should the record survive a reload, once a save format exists? This PRD keeps it for the session only.
- Should "???" show the type's name but not its stats? The draft hides both, so an unseen type reveals nothing.
