# PRD: Academy POC 01 — Boot and blank map

Status: completed. 2026-11-29

### Problem
The project boots a placeholder scene, but there is no game world yet. The next steps need a stable base to build on.

### Goal
Opening the page loads the game straight into an empty, bounded Academy map. Nothing else is on screen yet.

### Users & Roles
- **Player:** opens the page and sees the Academy.
- **Developer:** needs a known-good world to add the player to.

### Product Fit
Starts the Academy territory from the POC overview. No journey change.

### User Journeys Affected
New journey step: "Open game, arrive in the Academy". Nothing existing changes.

### Scope
**In scope:** the game boots into one Academy scene; a blank tile map with a defined size; rendering with pixel art on; viewport scaling.
**Out of scope:** any character, obstacle, HUD, input or game logic. Those are later PRDs.

### Requirements
- **REQ-1:** On load, the game opens directly into the Academy scene with no intermediate menu.
- **REQ-2:** The canvas fills the browser viewport. Pixel art stays crisp (no blur) whenever the map fits the window at 1x or larger; in smaller windows the map scales down to fit and may soften slightly.
- **REQ-3:** The Academy is a blank tile map of a fixed size, drawn as a plain ground grid, with a visible boundary.
- **REQ-4:** Rendering uses WebGL where available and Canvas where not.

### Edge Cases & Constraints
- Window resize or device rotation: the map rescales without a reload.
- Canvas fallback: the map still draws.
- Map size is one constant, so later PRDs can change it without restructuring.

### Acceptance Criteria Per Requirement
- **REQ-1:** Open the built page: the Academy scene is visible at once and the console shows no errors.
- **REQ-2:** Resize the window: the canvas fills it. At window sizes where the map fits at 1x or larger, tile edges stay sharp.
- **REQ-3:** The grid covers the whole map and the boundary is visible at the edges.
- **REQ-4:** Load with WebGL disabled: the map still draws.

### Open Questions
- Map size: a placeholder is fine (for example, 40 by 30 tiles). Confirm or pick another.
