# PRD: Aim settings

Status: draft. 2026-12-01

### Problem
[Shared one-button combat](completed/shared-one-button-combat.md) fixed one aim rule for everyone: a manual aim lasts only while it is used, the mouse for one second, and a nearest creature in reach always pulls the aim. Some players will want the old feel (an aim that stays where they put it), a longer or shorter mouse hold, or no auto-turn at all. Today the only way to change any of it is to edit `src/config/input.ts`.

### Goal
Each player changes how their own whelp's manual aim behaves from the pause menu, and the choice is still there on the next visit.

### Users & Roles
- **Every player**, each setting their own whelp. A player's choice never changes another whelp's aim.

### Product Fit
The aim rule is one pure step with a few inputs ([Shared one-button combat](completed/shared-one-button-combat.md)), so a setting is a parameter to that step, and nothing in game logic names a device. Saving per device follows [Control remapping](completed/controls-remap.md), so the two features share one settings store.

### User Journeys Affected
The pause menu gains an Aim page. Play itself is unchanged until a setting is changed.

```mermaid
flowchart TD
    A["Pause menu"] --> B["Aim page"]
    B --> C["Pick a setting"]
    C --> D["Change it with confirm, or left and right"]
    D --> E["Saved for this device; applies at once"]
    B --> F["Reset: defaults return"]
```

### Scope
**In scope**
- An Aim page in the pause menu for the opener's own device and whelp, with three settings:
  - **Manual aim:** `while used` (the default and today's rule) or `stay`, where the last manual aim holds until the next manual aim and nothing else turns the whelp, as before the shared rules.
  - **Auto-turn:** on (default) or off. Off drops the nearest-creature step, so the aim is manual, else the movement.
  - **Mouse hold:** 0.5, 1, 1.5, 2 or 3 seconds, default 1 (`MOUSE_AIM_HOLD_SEC`). Only the keyboard device shows it, and it only matters in `while used`.
- Settings saved in the browser per device (the keyboard, a pad by model, touch), with a reset to the defaults.
- The three settings enter the pure aim step as plain arguments.

**Out of scope**
- A per-clan, per-whelp-name or server-side profile.
- Sensitivity, dead zones and the touch drag distance.
- Remapping keys and buttons ([Control remapping](completed/controls-remap.md)).
- A settings screen in the lobby.

### Requirements
- **REQ-1 Aim page.** The pause menu has an Aim page showing the opener's own settings. Only the whelp that opened the menu changes them, as with the chest and shop pages.
- **REQ-2 Manual aim mode.** `while used` is the shared rule. `stay` keeps the last manual aim until the next manual aim, with auto-turn and movement no longer turning the whelp. Before any manual aim, `stay` follows the movement, as the old rule did.
- **REQ-3 Auto-turn.** With auto-turn off, the aim is the manual aim, else the way the whelp moves, else it holds, and creatures in reach never turn it.
- **REQ-4 Mouse hold.** The keyboard device's hold time is the chosen value, in place of the config constant, which stays the default. Other devices do not show the setting.
- **REQ-5 Applies at once and per device.** A change takes effect on the next frame. Each device keeps its own values, and a second whelp on another device is unaffected.
- **REQ-6 Saved.** Settings are saved in the browser per device kind, read at the start of a scene and written on change. A missing, blocked or unreadable store gives the defaults and never throws.
- **REQ-7 Reset.** A reset returns every setting for that device to its default.
- **REQ-8 Pure rule.** The aim step takes the mode and the auto-turn flag as arguments and names no device. Defaults reproduce [Shared one-button combat](completed/shared-one-button-combat.md) exactly.
- **REQ-9 Docs.** `controls.md` names the Aim page and the defaults, and the stale-doc test passes.

### Edge Cases & Constraints
- **Unknown or bad saved value:** that setting falls back to its default.
- **Pad index changes between visits:** settings follow the pad model, not its index, as remapping does.
- **Menu open mid-fight:** play is frozen while the pause menu is open, as now, so a change never lands mid-swing.
- **`stay` with auto-turn on:** auto-turn has no effect once a manual aim is held, which the page says in one line.
- **Touch:** the drag has no mouse hold, so only the first two settings show.

### Acceptance Criteria Per Requirement
- **REQ-1:** A menu test that the Aim page lists the opener's settings, and a second device's presses change nothing.
- **REQ-2:** Pure tests: `stay` holds a manual aim past a creature and past movement; `while used` returns to auto.
- **REQ-3:** A pure test: auto-turn off with a creature in reach follows the movement.
- **REQ-4:** A pure test through `stepMouseHold` with each chosen value; the keyboard page shows it and the pad page does not.
- **REQ-5:** A test that two devices hold different settings.
- **REQ-6:** Tests that a saved value loads back, and a blocked or missing store gives the defaults.
- **REQ-7:** A test that reset restores every default.
- **REQ-8:** The existing aim tests pass unchanged with the defaults.
- **REQ-9:** `npm run controls:doc` output matches and the stale-doc test passes.

### Open Questions
- **Where the page lives:** a tab beside the planned Controls tab, or one Settings tab holding both. Decide when the second of the two is built.
- **Shared store:** the browser store is shared with [Control remapping](completed/controls-remap.md). Whichever is built first defines it.
- **Is `stay` worth keeping:** it is the old behavior. Drop it if nobody asks for it after a play test.
