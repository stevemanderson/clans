# PRD: Control remapping

Status: draft. 2026-12-01

### Problem
Every key and button is fixed in `src/config/input.ts`. A player who wants attack on a face button, or movement on IJKL, can only get it by editing the table.

### Goal
A player changes any key or pad button from inside the game, with the device they are holding. The layout is still there on the next visit, and a reset brings the defaults back.

### Users & Roles
- **Keyboard players** and **pad players**, each remapping their own device.

### Product Fit
Every binding already lives in one table and game logic reads named actions, so a player's layout is one more layer over that table and nothing in game logic changes ([Standard controls](completed/controls-standard.md)). This follows Uprite Royale's gamepad remap (steal then replace, saved per device, reset to default), adapted to Clans' keyboard, many pad models and pause menu.

### User Journeys Affected
The pause menu gains a Controls tab.

```mermaid
flowchart TD
    A["Pause menu"] --> B["Controls tab"]
    B --> C["Pick an action"]
    C --> D["Press the new key or button"]
    D --> E["Saved on this device; the old owner of that key loses it"]
    E --> C
    B --> F["Reset: defaults return"]
```

### Scope
**In scope**
- A Controls tab in the pause menu for the opener's own device (keyboard, or a pad by model).
- Remapping keyboard keys and pad buttons, saved in the browser, and reset.
- Prompts that name a key or button following the layout.

**Out of scope**
- Remapping sticks, the mouse, the pad D-pad, aim, or touch buttons.
- Layouts on a server or shared between devices, and a Controls screen in the lobby.
- Any game rule change.

### Requirements
- **REQ-REMAP-1 Controls tab.** The pause menu has a Controls tab, added as one entry in `MENU_TABS` with its own page module. It lists the opener's device, each action's current binding, a Reset row and a Done row. On the touch device the tab shows the fixed touch layout and changes nothing.
- **REQ-REMAP-2 Remappable actions.** Keyboard: the four directions, attack, menu, confirm, cancel, tab previous and tab next. Pad: attack, menu, confirm, cancel, tab previous and tab next. Not remappable: the sticks, the pad D-pad, the mouse and aim.
- **REQ-REMAP-3 Assign.** With an action highlighted, the next key or pad button pressed becomes its binding, replacing every key it had. A key or button already used by another action is taken from that action. A button held when the page opens, or the press that selected the row, never assigns, and neither does key repeat.
- **REQ-REMAP-4 Stay reachable.** Menu, confirm and cancel always keep at least one binding. A press that would take the last one is refused with a line of text and nothing changes. Other actions may end with none and show "none".
- **REQ-REMAP-5 Navigation is fixed.** The page is always driven by the device's default confirm, cancel, direction and tab bindings as well as its current ones, so a bad layout never traps the player on it. A click or tap on a row selects it.
- **REQ-REMAP-6 Reserved.** The browser's own keys (F5, F11, F12), and on a pad the D-pad (indices 12 to 15) and Home, cannot be assigned. A press of one is ignored with a line of text.
- **REQ-REMAP-7 Saved per device.** The keyboard layout is saved once. A pad layout is saved under the pad's browser id, so a model keeps it in any slot. Every change saves at once. A layout that is missing, unreadable, or names an unknown action or key is ignored in favour of the default, and the game starts if storage is blocked.
- **REQ-REMAP-8 Used by the game.** `KEYBOARD_BINDINGS` and `gamepadButtonIndex` return the player's layout where they are read: keys once per scene start, pad buttons once per pad per frame. No scene or entity changes to read it.
- **REQ-REMAP-9 Prompts.** Text that names a key or button (the lobby's Join and Start lines, and any prompt a page shows) uses the current layout of the device it addresses, and "none" for an action without a binding.
- **REQ-REMAP-10 Reset.** Reset restores that device's defaults and removes its saved layout.
- **REQ-REMAP-11 Generated doc.** `references/documents/controls.md` still shows the defaults only, says so, and its stale-doc test passes.

### Edge Cases & Constraints
- Play is frozen while the pause menu is open, so a remap never races a swing.
- An unknown pad model starts from the standard-pad layout and saves under its own id.
- Bindings are by Phaser key code (the physical key), so non-US layouts read the same key. The page shows the name Phaser reports.
- Storage blocked: remaps last for the session only.
- Two devices cannot share a key, because each device has its own layout. Remapping the keyboard affects the keyboard device only.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-REMAP-1 | Pause menu: the tab follows Bestiary and lists the keyboard's actions and keys; on a pad, the pad's buttons by name; on touch, a read-only list. |
| REQ-REMAP-2, REQ-REMAP-6 | A unit test over the action list and the reserved set. In game, F5 or the D-pad while assigning does nothing and shows the line. |
| REQ-REMAP-3 | Put attack on K: K attacks, Space does not, and the action K had loses K. A key held at page open does not assign. |
| REQ-REMAP-4 | Try to take confirm's last key: refused with text, layout unchanged. |
| REQ-REMAP-5 | Set attack to none, then to a key, using only default navigation: the page stays usable. |
| REQ-REMAP-7, REQ-REMAP-10 | Remap, reload: it holds. Two pads of one model share it. A corrupted store gives the default. Reset gives the default and removes the saved layout. |
| REQ-REMAP-8 | A unit test: with an override, `KEYBOARD_BINDINGS` and `gamepadButtonIndex` return it. `git grep` shows no scene or entity reading a raw key or button. |
| REQ-REMAP-9 | With confirm on F, the lobby reads "F" for the keyboard slot. An unbound action reads "none". |
| REQ-REMAP-11 | `npm run controls:doc` lists defaults only and says so; `npm test` passes. |
| All | `npm test` and `npm run build` pass. With nothing saved, keyboard and pad play is unchanged. |

### Open Questions
1. Should an action keep two keys (arrow and WASD) when remapped, or one as written here?
2. Should the Controls tab also be reachable from the lobby, before the first game? Today a first game always starts on the defaults.

### Where to start
Build after [Mobile touch controls](completed/mobile-touch-controls.md) has merged, because the Controls tab reads the touch table column.
- A new pure `src/state/layout.ts`: assign with steal, the reserved sets, and load and save over an injected `Storage` so it runs under Node. Model: `assign`, `sanitizeLayout`, `loadLayout` and `saveLayout` in `../uprite-royale/public/src/remap.js`.
- A new `src/entities/ControlsPage.ts`, shaped like `src/entities/BestiaryPage.ts`, and one entry in `MENU_TABS` (`src/config/menu-tabs.ts`).
- `src/config/input.ts`: `KEYBOARD_BINDINGS` is a constant built at load, and `gamepadButtonIndex` reads the table. Give both an override layer.
- `src/input/InputActions.ts:56`: keys are bound in the constructor, so read the saved layout there.
- `src/scenes/LobbyScene.ts`: the "Join:" and "Start:" lines in `redraw` become layout-aware.
- Tests: a new `tests/layout.test.ts`, added to the `test` script in `package.json`.
