# PRD: Shared one-button combat

Status: completed. 2026-12-01

### Problem
[Touch one-button combat](completed/touch-one-button-combat.md) gave the phone an aim that works with one attack button: it faces the movement, turns to a close creature, and a manual aim overrides both. The keyboard and the pad still use the older rule, where the first mouse or right-stick aim holds for good and movement never turns the whelp again. A keyboard-only or one-handed pad player cannot aim at all, and a player who aimed once keeps facing that way after walking off.

### Goal
Every device aims by the same three steps: a manual aim while it is being used, else the nearest creature in weapon reach, else the way the whelp moves. Keyboard and pad play stays as good as it is for anyone who aims by hand, and becomes playable with the movement keys and the attack key alone.

### Users & Roles
- **Keyboard and mouse players.**
- **Pad players**, one pad per whelp.
- **Touch players:** unchanged.

### Product Fit
One aim rule for every device keeps the control table simple and means magic, when it comes, aims the same way everywhere ([Standard controls](completed/controls-standard.md)). The rules are already pure and device-agnostic (`stepAutoAim`, touch-one-button-combat REQ-9), so this is mostly about what each device counts as a manual aim.

### User Journeys Affected
Play only. Menus and the lobby are unchanged.

```mermaid
flowchart TD
    A["Whelp in play, any device"] --> B{"Manual aim active?"}
    B -- "yes" --> C["Aim is the manual direction"]
    B -- "no" --> D{"Creature within weapon reach?"}
    D -- "yes" --> E["Aim turns to the nearest creature"]
    D -- "no" --> F["Aim follows the way the whelp moves"]
    C --> G["Attack swings or fires along the aim"]
    E --> G
    F --> G
```

What counts as a manual aim, per device:

```mermaid
stateDiagram-v2
    [*] --> Auto
    Auto --> Manual: mouse moves over the canvas, or the left button goes down
    Manual --> Manual: mouse moves again or the left button stays down
    Manual --> Auto: 1 second with no mouse movement and no button down
    Manual --> Auto: pointer leaves the canvas
```

### Scope
**In scope**
- Keyboard device: the mouse is a manual aim for a short time after it moves, and while the left button is down.
- Pad device: the right stick past the dead zone is a manual aim, and letting go ends it.
- One aim step for every device in the scene: the old hold-forever step (`stepAim`) and the `autoAim` flag are retired.
- Control table, generated `controls.md` and tests updated to match.

**Out of scope**
- A turn-in-place control for the keyboard. The mouse covers anyone who wants a manual aim, and a held key can come later if keyboard-only play feels stuck.
- Remapping (see [Control remapping](controls-remap.md)).
- Magic, a command selector and lock-on.
- Any change to weapons, reach, cooldowns, the aim cone or the touch device.

### Requirements
- **REQ-1 One aim step.** Every device's aim each frame is: the manual aim if one is active (REQ-2, REQ-3), else the direction to the nearest living creature in weapon reach, else the way the whelp moves, else it holds. The keyboard, pads and touch all use `stepAutoAim`, and `stepAim` and the `aimed` flag are gone.
- **REQ-2 Mouse aim.** On the keyboard device, the mouse is a manual aim, pointing from the whelp to the pointer's world point, while any of these hold: the pointer moved over the canvas in the last 1 second (`MOUSE_AIM_HOLD_SEC`, one config value), or the left button is down. After that it hands the aim to auto-turn and movement. A pointer that leaves the canvas ends it at once.
- **REQ-3 Stick aim.** On a pad, the right stick past the dead zone is a manual aim and ends the frame it returns inside the dead zone, as a touch drag does.
- **REQ-4 Keyboard alone.** With no mouse movement, the keyboard player faces their movement and turns to creatures in reach, and attack (Space or J) swings along that aim.
- **REQ-5 The pointer follows the camera.** The mouse aim uses the pointer's current world point every frame, not the point where it last moved, so the aim stays on the pointer while the camera follows the whelp.
- **REQ-6 Devices stay separate.** Each whelp aims from its own device's input. A mouse never aims a pad's whelp, and a stick never aims the keyboard's.
- **REQ-7 Menus unchanged.** The lobby and every menu read nothing new, and the mouse and sticks do what they did there.
- **REQ-8 Touch unchanged.** The touch device behaves exactly as built in [Touch one-button combat](completed/touch-one-button-combat.md).
- **REQ-9 Tables and docs.** The control table and `controls.md` say the keyboard aims with the mouse or automatically, and the pad with the right stick or automatically. The stale-doc test passes.

### Edge Cases & Constraints
- **Resting mouse:** a pointer that sits still on the canvas stops being a manual aim after the hold time, so auto-turn is not blocked by a mouse nobody is using. Holding the left button keeps it manual, because click-to-attack aims at the click.
- **Mouse and keyboard keys together:** moving with WASD while the mouse moves keeps the aim on the pointer. Stopping the mouse for a second returns the aim to auto-turn or the movement.
- **Pointer over the whelp:** the existing "too close to aim" case gives no direction, so the aim falls back to auto-turn.
- **Frozen whelp:** cannot move or swing, but the manual aim still turns it.
- **Changed feel for existing players:** an aim no longer holds forever after the last mouse move or stick push. This is the intended change, and the learnings entry should say so.
- **Not verified on device here:** the one-second mouse hold needs a hands-on check.

### Acceptance Criteria Per Requirement
- **REQ-1:** Pure tests: each device input reaches `stepAutoAim` only; no test references `stepAim` or `aimed`; the scene has one aim path.
- **REQ-2:** A pure test of a small hold timer: it is active at 0.9 s after movement, not at 1.1 s, active while the button is down, and cleared when the pointer leaves the canvas.
- **REQ-3:** A pure test through `stickAimDirection` plus `stepAutoAim`: past the dead zone gives the stick direction, inside gives auto.
- **REQ-4:** A pure test: no manual aim, a creature in reach, aim goes to it; none, aim follows the move.
- **REQ-5:** A test that a pointer at a fixed world point gives a different direction as the whelp moves.
- **REQ-6:** Existing multi-device tests pass, and a test that one device's frame never sets another's aim.
- **REQ-7:** Existing menu tests pass unchanged.
- **REQ-8:** Existing touch and stick tests pass unchanged.
- **REQ-9:** `npm run controls:doc` output matches and the stale-doc test passes.

### Open Questions
- **Hold time:** 1 second is a first guess. A play test may want 0.5 to 2 seconds.
- **Turn in place for keyboard:** left out on purpose, see scope.
