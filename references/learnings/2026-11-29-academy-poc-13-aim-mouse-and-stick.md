# Academy POC 13: aim with mouse or right stick — 2026-11-29
**What was built:** The attack swings along an aim instead of at the nearest creature. The mouse aims on desktop and the right stick aims on a controller. The attack hits the nearest living creature that is in reach and inside a 45-degree cone centred on the aim. A left click attacks on desktop, and the attack button on a pad is now the right trigger (it was X). With no aim input the whelp faces the way it last moved, starting down.

**Key decisions:**
- The aim rules are pure, in `src/state/aim.ts`: `stepAim` decides which input the aim follows, `inAimCone` tests the cone, and `nearestInAim` picks the target. The stick wins over the mouse on the same frame. Until something aims, the aim follows the movement input, and after that movement does not change it.
- The input layer returns directions, not pointer or stick positions. `aimFromMouse(origin)` takes the whelp's position and returns a unit vector or null, so game state never reads the pointer.
- The mouse only aims on frames where it moved, over the canvas, and not on the whelp. A resting pointer therefore does not override a released stick. This is a deliberate deviation from the literal REQ-40 wording; see Open.
- The cone uses a cosine test with a small epsilon, so a creature exactly on the aim line counts. A creature exactly on the whelp's centre has no direction and also counts as inside.
- The attack button moved to RT: index 7 on standard pads, and index 9 on the SN30 Pro, from the override in `src/config/input.ts`. The index was reported by Steve.
- `nearestLiving` in `src/state/combat.ts` is no longer called by the game. It remains only for its tests.

**Patterns introduced:**
- Pointer gating: the input layer listens to the canvas `pointerenter` and `pointerleave` events for mouse pointers only, and removes them in `destroy()` on scene shutdown. It also checks `wasTouch`, so a touch never aims or attacks.
- Pad button overrides stay in `GAMEPAD_OVERRIDES`. A remap is one entry there, not a change to game code.

**Files changed:**
- `src/state/aim.ts` (new), `tests/aim.test.ts` (new).
- `src/input/InputActions.ts`: mouse and stick aim, mouse click as the attack, canvas listeners.
- `src/scenes/AcademyScene.ts`: aim state, targeting by `nearestInAim`, swing arc drawn along the aim.
- `src/config/combat.ts`: `AIM_CONE_HALF_ANGLE_DEG`.
- `src/config/input.ts`: attack moves to RT, and the SN30 Pro override.
- `tests/menu-tabs.test.ts`: the SN30 attack assertion now expects index 9.
- `package.json`: `npm test` runs `tests/aim.test.ts`.

**Verified:**
- `npm test`: 190 checks pass across all suites, including 27 aim checks covering REQ-40 to REQ-43 and the cone edges.
- `npm run typecheck` passes, run with dependencies linked into the worktree.
- QA (`qa-verification`): ship on the automated evidence, with the gaps below.
- Code review (`/code-review medium --fix`): the hover-on-start fix was applied. The others were not applied; see Open.
- Steve checked mouse aiming in the browser after merging.

**Open and not verified:**
- REQ-40 says the pointer's position sets the aim. Today the aim updates only when the pointer moves, so a whelp that walks while the pointer sits still does not re-aim. Either the PRD wording changes to "pointer movement sets the aim", or a resting pointer needs another way to yield to the stick.
- The right trigger on a standard pad is not tested, and neither is the SN30 Pro's index 9 in the browser.
- Click attack, stick aim, and the aim cone in the browser are not checked. The input layer has no automated test.
- If the mouse button is still down when the pause menu closes, the first frame after closing may swing.
- The swing arc in `src/entities/SwingArc.ts` is 40 degrees wide, and the cone is 45, so the drawn arc and the hit cone do not match exactly.
- The PRD status still reads "draft".

**Links:** PRD `docs/prds/academy-poc-13-aim-mouse-and-stick.md`; previous entry `2026-11-29-academy-poc-12-bestiary-menu.md`; stack reference `references/documents/stack.md`.
