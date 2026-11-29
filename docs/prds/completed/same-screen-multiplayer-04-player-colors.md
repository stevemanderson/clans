# PRD: Same-screen multiplayer 04 — Player colors

Status: completed. 2026-11-29

### Problem
Every whelp is the same orange. With two to four players on one shared screen, nobody can tell whose whelp is whose, and the HUD strips look identical apart from their slot number.

### Goal
Each joined whelp has its own body color on the map, and its HUD portrait uses the same color. A player can find their whelp at a glance. The color is set by join order, so it needs no player choice.

### Users & Roles
- **Player:** finds their own whelp on the shared screen and matches it to its HUD strip.
- **Designer (Steve) and playtesters:** judge whether the colors read clearly with four whelps.

### Product Fit
A small slice of the same-screen series. It makes the shared screen readable before a later slice adds anything more. It adds no choice and no menu.

### User Journeys Affected
Extends **Academy: join a second player** (the join step) and the HUD strip the player sees for their whelp.

```mermaid
flowchart LR
    join[Device joins, gets the next whelp] --> pick[Its color is the next one in the palette]
    pick --> sprite[Whelp sprite drawn in that color]
    pick --> portrait[Its HUD portrait drawn in the same color]
    sprite --> find[Player finds their whelp on the shared screen]
    portrait --> find
```

### Scope
**In scope:**
- A palette of four colors, one per joinable whelp (MAX_WHELPS is four).
- Join order picks the color: the first whelp gets the first color, the second whelp the second, and so on.
- The whelp's body color on the map.
- The HUD portrait color in that whelp's strip, matching the whelp.

**Out of scope:**
- Player choice of color, and any color menu.
- Remembering a color across sessions.
- Changing the outline, eyes, HP bar or XP bar colors.
- Real sprite art. The placeholder shape stays; only its body color changes.

### Requirements
- **REQ-52:** Each joined whelp has a body color from a fixed palette of four colors, picked by its join order: the first whelp gets the first color, and so on. The palette holds one color per whelp the cap allows.
- **REQ-53:** The whelp's HUD portrait is drawn in the same color as its body, so a strip matches its whelp.
- **REQ-54:** The first whelp keeps the orange it has today, so a one-player game looks as it did before.

### Edge Cases & Constraints
- The four colors are told apart from each other, from the creature's teal body, and from the HP and XP bar colors. Chosen in config, so a playtest can swap them.
- The color is fixed to the join slot. A joystick that unplugs and plugs back in keeps its whelp, so it keeps its color (REQ-37 of the join PRD).
- A color is set once, when the whelp is made. No change during play.
- A color the palette cannot supply does not break the game: the palette is sized to the cap, and a whelp beyond it is refused before it is made (REQ-29 of the join PRD).

### Acceptance Criteria Per Requirement
- **REQ-52:** Join four whelps in order: each has a different color, and they match the palette in order. The first is orange.
- **REQ-53:** For each joined whelp, the HUD portrait color equals that whelp's body color.
- **REQ-54:** With one player, the whelp and its portrait are the same orange as before this change.

### Open Questions
- **Palette values.** Placeholder colors, chosen to be told apart on screen. Tune in playtesting.
