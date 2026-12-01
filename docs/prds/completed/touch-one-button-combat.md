# PRD: Touch one-button combat

Status: completed. 2026-12-01

### Problem
The touch layout from [Mobile touch controls](completed/mobile-touch-controls.md) has a right aim stick and a separate ATTACK button. A player has two thumbs: the right thumb cannot hold the stick and press ATTACK at once, so a whelp cannot aim and swing together.

### Goal
Fight with the left thumb moving and the right thumb on one ATTACK button. The feel is inspired by the one-button, face-where-you-walk play of Final Fantasy Crystal Chronicles, with two additions of our own. The whelp faces where it walks and turns to a creature that comes close. Holding ATTACK and dragging aims by hand, as in PUBG Mobile's fire button, so one thumb aims and attacks together.

### Users & Roles
- **Phone and tablet players**, landscape, one thumb per side.
- **Keyboard and pad players:** unaffected (mouse aim and the pad's right stick stay).

### Product Fit
Touch has to be playable with thumbs alone ([Mobile touch controls](completed/mobile-touch-controls.md) goal). The aim stick met the letter of that and not the spirit. Aim rules stay pure state ([Academy POC 13](../../../references/learnings/2026-11-29-academy-poc-13-aim-mouse-and-stick.md)); this adds new ways an aim is set and removes none. The new rules are written as pure state that any device can use, with touch the first user, so the follow-up PRD for keyboard and pad needs no new aim logic.

### User Journeys Affected
Play only. The lobby, menus and every other device are unchanged.

```mermaid
flowchart TD
    A["Touch player in play"] --> B["Left stick moves the whelp"]
    B --> C{"ATTACK held and dragged?"}
    C -- "yes" --> D["Aim is the drag direction"]
    C -- "no" --> E{"Creature within weapon reach?"}
    E -- "yes" --> F["Aim turns to the nearest creature"]
    E -- "no" --> G["Aim follows the way the whelp moves"]
    D --> H["ATTACK swings or fires along the aim"]
    F --> H
    G --> H
```

### Scope
**In scope**
- Remove the right aim stick from the touch layout. The ATTACK button takes its place, larger.
- ATTACK doubles as an aim control: holding it and dragging sets the aim.
- Touch-only aim rules: follow movement, auto-turn to a close creature, and manual drag aim.
- Layout check, control table, generated `controls.md` and tests updated to match.

**Out of scope**
- Any change to keyboard, mouse or pad aim.
- Auto-attack: the whelp only swings while ATTACK is held.
- Turning on the spot without attacking. It can come back as a separate control if play shows a need.
- Changes to weapons, reach, cooldowns or the aim cone.
- Lock-on that sticks to one creature.
- Magic and a command selector. They come later, and ATTACK's size and place leave room for it to become the "use selected command" button, with the same drag setting where a spell goes.
- Keyboard and pad. A second PRD, built after this one has merged, applies the same rules to them: auto-turn and face-follows-movement for every device, with the mouse and the pad's right stick kept as the manual override, and a way to turn in place if one is wanted by then.

### Requirements
- **REQ-1 One attack control.** The touch layout has no aim stick. Its move stick and its ATTACK button work together, each with its own touch point, as before ([Mobile touch controls](completed/mobile-touch-controls.md) REQ-TOUCH-8). ATTACK is large and sits where the aim stick was.
- **REQ-2 Face follows movement.** For the touch device, while the move stick is past the dead zone and there is no manual aim (REQ-4), the aim is the direction the whelp is moving, every frame. Letting go leaves the aim where it was.
- **REQ-3 Auto-turn to a close creature.** For the touch device with no manual aim, when a living creature is within the whelp's weapon reach, the aim points at the nearest one, every frame, even while the whelp moves. When none is, REQ-2 applies.
- **REQ-4 Drag aim.** While ATTACK is held, dragging the thumb away from where it touched down, past the dead zone, sets the aim to the drag direction, as the pad's right stick does. It overrides REQ-2 and REQ-3 for as long as the drag is past the dead zone, and the attack keeps running. Moving the thumb back inside the dead zone, or letting go, ends the manual aim, and REQ-2 and REQ-3 apply again. A press with no drag attacks along the automatic aim.
- **REQ-5 One thumb, one touch.** Aiming never needs a second finger. A drag that leaves the button's box stays with the button until released. A second finger never takes the move stick or the ATTACK touch while either is held, and the button releases on cancel, blur, rotation or hiding like every control.
- **REQ-6 Menus unchanged.** In the lobby and every menu the move stick still presses directions, and ATTACK drags aim nothing.
- **REQ-7 Other devices unchanged.** The keyboard's mouse aim and the pad's right stick behave as before, and a touch device beside them aims by its own rules only (REQ-2 to REQ-4).
- **REQ-8 Layout and tables.** The layout check no longer requires an aim stick and still requires the move stick, rejects duplicate actions and rejects overlaps on a side. The control table and generated `controls.md` name the touch aim as automatic, with a drag on ATTACK, and the stale-doc test passes.
- **REQ-9 Device-agnostic rules.** The follow-movement, auto-turn and manual-aim rules are pure functions in `src/state/aim.ts` that take their inputs as arguments and name no device, so another device can use them without changes there.

### Edge Cases & Constraints
- **Several creatures at the same distance:** the first in the creature list wins, so the aim does not flicker.
- **A creature at the whelp's own centre:** it has no direction, so it is skipped and the aim follows the movement (REQ-2), as it does with no creature.
- **Ranged weapon (the bow):** reach is the bow's range, so the whelp turns to a creature up to that far away. Melee reach is short, so auto-turn only happens when the creature is close.
- **Walking away from a creature:** the aim stays on it while it is in reach, so the whelp backs away while facing it. Leaving reach returns the aim to the movement.
- **Drag with no attack ready:** the aim still follows the drag during the weapon's cooldown, so the next swing goes where the thumb points.
- **A stalled whelp (frozen):** cannot move or swing; a drag still turns the aim.
- **Safe maps (Academy):** there are no creatures, so only REQ-2 and REQ-4 matter, and ATTACK does nothing as before.
- **Dead zone:** the drag dead zone is the existing `STICK_DEAD_ZONE`, so a tap with a little finger roll does not count as an aim.
- **Not verified on device here:** thumb reach, button size and drag distance need a phone.

### Acceptance Criteria Per Requirement
- **REQ-1:** The layout has no `aim` stick, ATTACK is large on the right, and both thumbs work at once in a headless screenshot at 640 by 360 with controls clear of the HUD strip.
- **REQ-2:** A pure test: no creature in reach, the stick pushed right and no manual aim, the aim is right; after release it is still right.
- **REQ-3:** A pure test: a creature up and to the right within reach turns the aim to it while the stick is pushed left; the same creature beyond reach does not.
- **REQ-4:** A pure test: a drag past the dead zone sets the aim over a close creature; moving back inside the dead zone returns the aim to the creature; a press with no drag leaves REQ-2 and REQ-3 in charge. A DOM check that the drag vector is the touch-down point to the current point.
- **REQ-5:** A DOM test: a drag that leaves the button box keeps its aim; a second pointer on the move stick or the button does not change a held one; cancel and blur clear the drag.
- **REQ-6:** Existing menu and lobby tests pass unchanged; a drag on ATTACK in a menu sets nothing.
- **REQ-7:** Existing aim tests for mouse and pad pass unchanged.
- **REQ-8:** `validateTouchLayout` tests for a layout with no aim stick, no move stick and overlaps; `npm run controls:doc` output matches and the stale-doc test passes.
- **REQ-9:** Pure tests call the rules with plain vectors and creature lists, with no input or Phaser import.

### Open Questions
- **Auto-turn distance:** this uses the weapon's reach. If the bow turning at long range feels too eager, cap it at a fixed number of tiles.
- **Drag distance:** this uses the existing dead zone and the button's size for full deflection. A play test may want a larger drag area than the button.
- **Overlap with [Touch hide toggle](touch-hide-toggle.md):** both edit `src/config/touch.ts`. Build one at a time, in the order they merge.
