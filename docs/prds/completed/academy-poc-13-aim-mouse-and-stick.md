# PRD: Academy POC 13 — Aim with mouse or right stick

Status: completed. 2026-11-29

### Problem
The attack hits the nearest creature in reach, whatever way the whelp faces. The player cannot choose where an attack goes, so with several creatures close together the attack goes where the game decides, not where the player points.

### Goal
The player aims an attack with the mouse on desktop or the right stick on a controller. The attack goes in the aimed direction and hits the nearest creature in that direction.

### Users & Roles
- **Player:** points at a creature and attacks it.
- **Developer:** tunes the aim cone and the aim sources from one config file.

### Product Fit
Aiming is what separates a directed attack from an automatic one. It also needs to exist before ranged weapons (PRD 14), which fire along the aim.

### User Journeys Affected
Replaces "Attack" in the POC overview with an aimed attack. The keyboard path is unchanged apart from the default direction.

### Scope
**In scope:** the mouse pointer sets the aim on desktop; the right stick sets the aim on a controller; a left click is the attack action on desktop; an aim cone that the attack hits within; a default aim when there is no aim input.
**Out of scope:** keyboard-only aim keys; touch-screen aim beyond the mouse path (a phone uses the right stick if it has a pad, else the default aim); weapons (PRD 14); the aim indicator's art; the tab row (PRD 10).

### Requirements
- **REQ-40:** On desktop, the mouse pointer's position relative to the whelp sets the aim direction. A left click is the attack action, during play only.
- **REQ-41:** The right stick sets the aim direction when pushed past the stick dead zone. Released, the aim stays where it was last set.
- **REQ-42:** An attack hits the nearest living creature within the attack's reach and inside the aim cone, which is centred on the aim direction. The cone's half-angle is one config value.
- **REQ-43:** With no aim input yet, the aim is the direction the whelp last moved, and the whelp starts facing down.

### Edge Cases & Constraints
- The pointer off the game canvas, or sitting on the whelp itself, does not change the aim. The last aim stays.
- Aim input is read in one place, the input layer (`src/input/InputActions.ts`), so game state never sees a pointer or a stick.
- While the pause menu is open, aim does not change and a click does not attack (PRD 09 freezes play). A click on a menu tab is a menu action (PRD 10), not an attack.
- A creature exactly on the aim line counts as inside the cone.
- An attack with no creature in its cone is a miss and still starts the cooldown (PRD 07).

### Acceptance Criteria Per Requirement
- **REQ-40:** Move the mouse to the right of the whelp, click: the attack goes right. Move it above, click: the attack goes up. With the menu open, the same click does not attack.
- **REQ-41:** Push the right stick left, press attack: the attack goes left. Let the stick go to centre and press attack: it still goes left.
- **REQ-42:** Two creatures, one in front and one behind the whelp, both in reach. Aim at the one in front and attack: only the one in front takes damage. Aim at the one behind: only that one takes damage.
- **REQ-43:** Start the game and attack without touching the mouse or stick: the attack goes down. Move right, then attack without aiming: the attack goes right.

### Open Questions
- Cone half-angle is a placeholder, 45 degrees to start. Tune it in playtesting.
- Should the aim have a visible indicator on the map? Not in this slice; the draft leaves it to the art pass.
