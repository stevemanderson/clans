# PRD: Same-screen multiplayer 03 — Per-whelp progression and respawn

Status: completed. 2026-11-29

### Problem
With several whelps fighting the same creatures, XP, loot and defeat still act as if there were one whelp. Each player needs their own growth, and one whelp falling must not stop the others.

### Goal
Each whelp has its own HP, level, XP, stat points, inventory and loot. Creatures are shared, and any whelp can attack any creature. A defeated whelp respawns on its own timer while the others keep playing.

### Users & Roles
- **Player:** grows their own whelp and keeps playing when another falls.
- **Designer (Steve) and playtesters:** judge whether the shared creatures and separate growth feel fair.

### Product Fit
Final slice of the series in `completed/same-screen-multiplayer.md`. Own growth is the decision that stops joining a friend from diluting anyone's progress.

### User Journeys Affected
Extends **Academy: join a second player** (defeat and reward steps) and the existing **Academy: first encounter** for each whelp.

```mermaid
flowchart LR
    fight[Whelps attack a shared creature] --> killed{Creature falls}
    killed -- yes --> credit[Killing blow's whelp gets XP and loot]
    killed -- no --> fight
    whelp[A whelp falls] --> respawn[Respawns at the gate after its timer]
    respawn --> play[That whelp keeps playing]
    whelp --> others[Other whelps keep playing]
```

### Scope
**In scope:**
- Per-whelp HP, level, XP, stat points, inventory and loot (kill credit to the whelp that landed the killing blow).
- Creatures shared: any whelp can attack any creature in range; a creature moves toward the nearest whelp and hits it on contact.
- Per-whelp defeat and respawn on its own timer. The game never ends because one whelp falls.

**Out of scope:**
- Shared inventory, shared XP or a party pool.
- Per-player pause menus.
- Creature AI beyond "nearest whelp".

### Requirements
- **REQ-32:** Each whelp has its own HP, level, XP, stat points, inventory and loot. A defeat grants XP and loot only to the whelp that landed the killing blow.
- **REQ-33:** Creatures are shared. Any whelp can attack any creature in range. A creature moves toward and hits the nearest whelp.
- **REQ-35:** A defeated whelp respawns at the gate on its own timer. The other whelps keep playing, and the game does not end.

### Edge Cases & Constraints
- A creature that two whelps hit in the same frame credits the whelp whose hit landed first in the frame order (a fixed rule, not random).
- A respawning whelp is not targeted by creatures until it is back on the map.
- A whelp that disconnects (PRD 01) and then falls is handled like any other defeat.
- Performance: 60 fps with four whelps and the creatures on screen.

### Acceptance Criteria Per Requirement
- **REQ-32:** Whelp A defeats a creature: A gains XP and loot, B's XP and inventory do not change.
- **REQ-33:** Two whelps attack the same creature: both can damage it. A creature near one whelp moves toward that whelp.
- **REQ-35:** Defeat whelp A: it respawns at the gate after the timer, while B keeps moving and fighting.

### Open Questions
- **Kill credit.** Proposed: the whelp that lands the killing blow. The alternative (everyone who hit it) is not chosen here.
- **Respawn timer.** Length is a placeholder for playtesting.
- **Stats and tuning.** HP, damage, XP and creature counts with four whelps are placeholders for playtesting.
