# PRD: Mobile touch controls

Status: completed. 2026-12-01

### Problem
Clans needs a keyboard or a gamepad. A phone or tablet has neither, so nobody can open the page and play. Uprite Royale solved this with on-screen controls, but Clans has a different shape of input: several devices on one screen, each a whelp, all read through one control table.

### Goal
Open Clans on a phone in landscape, tap to join, pick a clan, and play the whole Academy loop (move, aim, attack, use beds, chests and the shop, pause menu, Trial select) with thumbs alone. The keyboard and gamepad behave exactly as before. Adding a future input kind later means adding a source and a table column, not editing game logic.

### Users & Roles
- **Phone and tablet players**, landscape, one thumb per stick.
- **Mixed groups on one screen:** a phone beside a Bluetooth pad or a keyboard, each its own whelp (the four-whelp cap still holds).
- **Keyboard and pad players:** unaffected.

### Product Fit
Clans is built so that game logic reads named actions, never keys or buttons ([Standard controls](controls-standard.md), [Stack](../../../references/documents/stack.md): "keep the input layer separate from game state"). Touch is the first device that has to be drawn, not just read, which tests that promise. It follows Uprite Royale's phone controls (left stick, buttons, tap to start, gesture blocking), adapted to Clans' two-stick top-down combat.

### User Journeys Affected
The join journey gains a touch device. Play and every menu are unchanged for other devices.

```mermaid
flowchart TD
    A["Open page on a phone"] --> B["Touch controls appear"]
    B --> C["Tap USE to join the lobby"]
    C --> D["Fullscreen requested, landscape locked if allowed"]
    D --> E["Pick a clan with the stick, lock with USE"]
    E --> F["MENU starts the game"]
    F --> G["Left stick moves, right stick aims, ATTACK swings"]
    G --> H["MENU opens pause menu: stick or tap to choose, BACK closes"]
```

How a device feeds the game after this PRD:

```mermaid
flowchart LR
    K["Keyboard and mouse"] --> F["DeviceFrame"]
    P["Gamepad, one per pad"] --> F
    T["Touch: sticks, buttons, taps"] --> F
    F --> G["Game logic: named actions only"]
    C["Control table in src/config/input.ts"] -.-> K
    C -.-> P
    C -.-> T
    C -.-> D["Generated controls.md"]
```

### Scope
**In scope**
- Touch as its own device (`touch`) with its own lobby slot, clan choice and whelp, alongside the keyboard and pads.
- On-screen controls: a left move stick, a right aim stick, and ATTACK, USE (confirm), BACK (cancel) and MENU buttons.
- Direct taps in menus and lists, as the mouse click works today (tabs, bag cells, shop and chest cells, Trial rows).
- A touch column in the control table and in the generated `controls.md`, with the same stale-doc test.
- Generalising `InputActions` so each device kind (keyboard, pad, touch) is a source that builds a `DeviceFrame`, and the touch layout is data, not code.
- Phone page behaviour: gesture blocking, safe-area insets, fullscreen and landscape request, a rotate hint in portrait.

**Out of scope**
- Gamepad or keyboard remapping, a controls screen, a hide toggle for the touch buttons, and two players on one touch screen: each its own PRD: [Control remapping](../controls-remap.md), [Touch hide toggle](../touch-hide-toggle.md) and [Two players on one touch screen](../shared-touch-screen.md).
- Tilt, haptics, an installable app.
- A portrait layout (a hint asks for landscape).
- Changing any game rule, balance, map or menu content.

### Requirements
**Detection and device**
- **REQ-TOUCH-1 Detection.** Touch controls and the `touch` device exist when the primary pointer is coarse or the URL has `?touch=1`, and never on a normal desktop. A desktop with a mouse and keyboard shows no touch controls and lists no touch device.
- **REQ-TOUCH-2 Own device.** `touch` is a device id beside `keyboard` and `pad:<n>`. It joins the lobby, locks a clan, owns a whelp, a bed, a chest and a menu like any other. The four-whelp cap counts it. It never disconnects while the page is open.
- **REQ-TOUCH-3 Pointers belong to a device.** A touch never counts as a mouse click or mouse aim on the keyboard device, and a mouse never counts for the touch device. On a machine with both, each acts only for its own device.

**Controls**
- **REQ-TOUCH-4 Move.** A left stick gives analog movement through the same dead zone and rescale a pad's left stick gets (`STICK_DEAD_ZONE`). Pushing it further moves faster, up to the same top speed as the keyboard. In the lobby and every menu, pushing it past the dead zone presses up, down, left and right exactly as a pad's stick does.
- **REQ-TOUCH-5 Aim.** A right stick, while held past the dead zone, sets the aim exactly as a pad's right stick does (`stickAim`). Letting go leaves the aim where it was.
- **REQ-TOUCH-6 Attack.** An ATTACK button is held while touched, as a pad's RT is. It does not aim.
- **REQ-TOUCH-7 Use, back, menu.** USE gives `confirm`, BACK gives `cancel`, MENU gives `menu`, each a normal press on the frame it is touched. In play USE uses the nearest bed, chest, shopkeeper or door, as Confirm does for other devices.
- **REQ-TOUCH-8 Both thumbs at once.** The move stick, the aim stick and any button work together, each tracked by its own touch point. A second finger never steals a stick that is already held.
- **REQ-TOUCH-9 Tabs.** Tab switching has no on-screen button: a tap on a tab, as a click does for the keyboard device. The control table says "Tap a tab" for it.

**Taps in menus**
- **REQ-TOUCH-10 Tap targets.** A tap on the canvas, anywhere there is no on-screen control, reaches the touch device's frame as `pointerPressed`, the same field a mouse click fills for the keyboard device. Every page that handles a click today (pause tabs, inventory and slot cells and submenu options, chest and shop cells, Trial select rows, the lobby) does the same for a tap, with no page-specific touch code.
- **REQ-TOUCH-11 Owner only.** A tap acts only for the touch device. If a pad owns the open menu, a tap does nothing, as a pad owner's mouse click does nothing today.

**Control table and generalisation**
- **REQ-TOUCH-12 One table.** Each row of `CONTROLS` gains a touch entry: a label for the control (for example "ATTACK button", "Left stick") or null. The touch layout (which control sits where, its size, its action) is data in `src/config/`, validated at startup like the pad profiles, and no scene or entity names a touch control.
- **REQ-TOUCH-13 Sources.** `InputActions` builds each device's `DeviceFrame` from a source per device kind (keyboard and mouse, pad, touch), all returning the same shape. Game scenes read frames only. Adding a device kind changes `InputActions` and the table, and no scene.
- **REQ-TOUCH-14 Pure stick maths.** The step from a drag offset to a stick vector (centre, radius, dead zone, clamp) is a pure function with no Phaser or DOM import, and is tested.
- **REQ-TOUCH-15 Generated reference.** `npm run controls:doc` writes a Touch column into `references/documents/controls.md`, and the stale-doc test covers it. Keyboard, mouse and pad columns are unchanged.

**Phone page**
- **REQ-TOUCH-16 Start gesture.** The first touch on the on-screen controls requests fullscreen and tries to lock landscape. If the browser refuses either, play continues.
- **REQ-TOUCH-17 No stray gestures.** Pinch zoom, double-tap zoom, page scroll, pull-to-refresh, text selection and the long-press menu are blocked on the game page.
- **REQ-TOUCH-18 Safe areas.** The controls respect the device's safe-area insets, and the viewport covers the notch area so insets apply.
- **REQ-TOUCH-19 Rotate hint.** In portrait on a touch device, a message asks the player to rotate, and the controls stay out of the way. Rotating back to landscape removes it with no reload.
- **REQ-TOUCH-20 Draw order.** The controls sit above the canvas and never inside the game or HUD cameras. They do not cover the centre of the screen, and they do not cover a joined whelp's HUD strip text on a 640 by 360 viewport.
- **REQ-TOUCH-21 Unchanged elsewhere.** With no touch device, the keyboard and pad behave, and every existing test passes, as before.

### Edge Cases & Constraints
- **Joined but the controls vanish:** the touch device never leaves `devices()` once the page has shown the controls, so a rotate or resize cannot drop a whelp.
- **Hybrid devices** (a tablet with a trackpad): `?touch=1` or a coarse primary pointer shows the controls. The keyboard device still exists and is told apart by REQ-TOUCH-3.
- **A phone and the same player's pad:** two devices, two whelps. Nothing merges them.
- **Fullscreen or orientation lock refused** (iOS Safari): the game still plays.
- **First tap and the lobby:** USE in the lobby joins the slot and must not also lock the clan on the same frame, as `stepClanChoice` already guarantees for one press.
- **Dropped touch:** `pointercancel` (an incoming call, a system gesture) releases that stick or button, so nothing sticks held.
- **Small screens:** four whelps' strips are already compact below 200 px (`HUD_COMPACT_BELOW_PX`); the controls must not hide them.
- **Performance:** Phaser does not scale for device pixel ratio by default, so no cap is needed. Measure frame rate on a real phone before calling this done.
- **Testing:** touch events cannot be driven by a plain tap in an emulator; drag tests need real pointer events.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-TOUCH-1 | On a phone and in a desktop browser: only the phone shows controls. `?touch=1` shows them on a desktop. A unit test covers the detection function with `coarse` and the query string. |
| REQ-TOUCH-2 | Lobby shows a slot labelled Touch after USE. A touch and two pads fill three slots; a fifth device is refused with the join message. |
| REQ-TOUCH-3 | With `?touch=1` on a desktop: a mouse click does not act for the touch whelp, and a tap does not act for the keyboard whelp. |
| REQ-TOUCH-4 | Drag the left stick a short and a long way: speed differs, long reaches top speed. In the clan picker the stick moves the choice. A unit test covers the dead zone and clamp. |
| REQ-TOUCH-5 | Hold the right stick: the attack faces it. Release: the aim stays. |
| REQ-TOUCH-6, REQ-TOUCH-7 | Tap each button and see its effect; ATTACK held swings repeatedly as RT does; USE next to a bed heals its owner. |
| REQ-TOUCH-8 | Hold both sticks and tap ATTACK at once: all three work. Lift one finger: the others keep working. |
| REQ-TOUCH-9, REQ-TOUCH-10, REQ-TOUCH-11 | Tap each pause tab, a bag cell, a chest cell, a shop cell and a Trial row: each acts as a click does. With a pad owning the menu, a tap does nothing. |
| REQ-TOUCH-12, REQ-TOUCH-13 | Read the diff: `CONTROLS` has a touch field per row, a startup validator throws on an unknown action in the layout, and no file under `src/scenes` or `src/entities` names a touch control. A frame test builds the same `DeviceFrame` from each source. |
| REQ-TOUCH-14 | A pure test of the stick vector: inside the dead zone gives zero, beyond the radius clamps to length 1, direction is preserved. |
| REQ-TOUCH-15 | `npm run controls:doc` produces the touch column; editing the table without regenerating fails `npm test`. |
| REQ-TOUCH-16 to REQ-TOUCH-19 | On a real phone and in browser emulation: first tap goes fullscreen; pinch, double-tap and long-press do nothing; controls clear of the notch; portrait shows the hint and landscape removes it. |
| REQ-TOUCH-20 | Screenshot at 640 by 360 with four whelps: no strip text is covered, and the centre is clear. |
| REQ-TOUCH-21 | `npm test` and `npm run build` pass. Keyboard and pad play is unchanged by hand. |

### Open Questions
1. Do the stick and button sizes feel right to a thumb? Needs a real phone, not an emulator.
2. Should a Bluetooth pad connecting hide the touch controls (as Uprite Royale does), or leave them for the phone's own player? This PRD leaves them shown.
3. Should ATTACK get a second "hold to lock aim" behaviour later for thumbs that cover the aim stick? Not now.

### Where to start
- `src/config/input.ts`: add a `touch` field to `ControlRow` and fill each row of `CONTROLS` (the table is `CONTROLS`, with `validateProfiles` as the model for a startup check). Add the touch layout as data here or in a new `src/config/touch.ts` with its own validator.
- `src/config/controls-doc.ts`: add a Touch column to `renderControlsDoc`; regenerate `references/documents/controls.md` with `npm run controls:doc`.
- `src/config/players.ts:7` (`KEYBOARD_DEVICE`): add `TOUCH_DEVICE = "touch"` here and re-export it from `src/state/players.ts:15`.
- `src/input/InputActions.ts:103` (`update`): the keyboard and pad frames are built inline. Split these into sources (keyboard, pad) and add a touch source. The pad's dead-zone rescale in `padDirection` (line 192) and `stickAim` (line 183) are the model; move the shared stick maths to a new pure `src/state/stick.ts`.
- `src/input/InputActions.ts:76` (`onPointerDown`): today every pointer, touch included, fills the keyboard device's `click`. Route by `pointer.wasTouch` so a touch tap fills only the touch frame. Line 107 already excludes touch from mouse aim.
- A new `src/input/TouchControls.ts`: the DOM overlay (sticks and buttons) that the touch source reads each frame. The model is `public/src/touch.js` in `../uprite-royale` (pointer capture per stick, `pointercancel` release, `touch-action: none`, gesture blockers).
- `index.html`: add `viewport-fit=cover`, the overlay container, safe-area CSS and the rotate hint. `src/main.ts` needs no scale change.
- `src/scenes/LobbyScene.ts:138` (`labelFor`): add a `Touch` label. The join, lock and start logic already works per device.
- `src/state/menu.ts:19` (`menuPresses`): already passes `pointerPressed` as `click`; check that `PauseMenu.ts:92`, the chest, shop and Trial select pages take a click from any owner's frame.
- Tests: `tests/controls.test.ts` (add the touch column and stale-doc check) and a new `tests/stick.test.ts` (add to the `test` script in `package.json`).
