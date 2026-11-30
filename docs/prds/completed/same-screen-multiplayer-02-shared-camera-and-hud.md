# PRD: Same-screen multiplayer 02 — Shared camera and HUD strips

Status: completed. 2026-11-29

### Problem
With several whelps on one screen, a single camera that follows one whelp leaves the others off-screen, and the single HUD strip shows only one whelp's status.

### Goal
One camera keeps every living whelp in view as they spread across the map. Each joined whelp has its own HUD strip, showing its device slot, HP, level and XP.

### Users & Roles
- **Player:** sees every whelp and each whelp's status without leaving the screen.
- **Designer (Steve) and playtesters:** judge whether the zoomed-out view stays readable with four whelps.

### Product Fit
Second slice of the series in `completed/same-screen-multiplayer.md`. Shared-screen play needs the whole party visible, which the stack reference's "one shared screen" implies.

### User Journeys Affected
Extends **Academy: join a second player**: the step "Shared camera fits every whelp" is new.

```mermaid
flowchart LR
    join[New whelp joins] --> fit[Camera fits every living whelp]
    fit --> spread{Whelps spread apart?}
    spread -- yes --> out[Zoom out, not below the minimum]
    spread -- no --> in[Zoom in, at most the current level]
    out --> view[Every whelp visible, HUD strip per whelp]
    in --> view
```

### Scope
**In scope:**
- One camera for all living whelps, zooming out as they spread, down to a minimum zoom.
- One HUD strip per joined whelp, showing its device slot, HP, level and XP.
- The HUD stays fixed to the screen at zoom 1 (stack decision).

**Out of scope:**
- Split-screen.
- Per-whelp progression and respawn (slice 03).

### Requirements
- **REQ-31:** All whelps share one camera. It keeps every living whelp in view, and it zooms out as they spread apart, down to a minimum zoom that is still playable.
- **REQ-34:** Each joined whelp has its own status strip on the HUD, showing its device slot number, HP, level and XP.

### Edge Cases & Constraints
- A defeated whelp (until slice 03 it does not respawn) is not kept in view; the camera fits the living whelps only.
- The map and the HUD stay readable at the minimum zoom.
- Zoom changes are smooth, not a jump.
- Four strips fit along the bottom without hiding the play area.
- The whole-number zoom rule from the stack reference may not fit a camera that must zoom out to fit four whelps. Needs a decision (see Open Questions).

### Acceptance Criteria Per Requirement
- **REQ-31:** Walk two whelps to opposite ends of the map: both stay visible, and the camera zooms out to fit them. Walk them back together: the camera zooms in again.
- **REQ-34:** With two whelps joined, two HUD strips show, each with its slot number and its own numbers. Four whelps show four strips.

### Open Questions
- **Zoom floor.** The minimum zoom with four whelps spread across the map is not set. Needs a playtest.
- **Whole-number zoom.** Keep the whole-number zoom rule (crisp pixels) and accept a coarser zoom step, or allow fractional zoom and accept softer pixels? Decide at build time.
