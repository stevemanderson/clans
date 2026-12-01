# Academy and Trials 07: Trial select menu — 2026-11-30

**What was built:** A group phase (`"academy" | "trialSelect" | "trial"`, `src/state/phase.ts`) that every joined whelp shares. The moment every joined whelp is ready, the Trial select menu opens and play freezes; every joined device drives its one shared cursor, the first device to confirm (or the keyboard's click on a row) picks that Trial, and any device's cancel closes the menu and blocks that one whelp's readiness until it leaves and re-enters the ready area. A pick restarts the scene on the picked Trial's map, the same mechanism the old temporary door used. The Academy's own temporary door (slice 03) is gone; the training ground's temporary exit back to the dorm rooms stays until slice 10.

**Key decisions:**
- The shared-cursor, multi-device frame logic is pure state (`stepTrialSelect()`, `src/state/phase.ts`), not owned by the entity the way `PauseMenu`/`ChestPage` own one device's presses. `TrialSelect` (`src/entities/TrialSelect.ts`) is a plain view: it renders a cursor row the scene computed and reports which row a screen point hits, so the menu stays testable without Phaser even though several devices drive it in the same frame.
- Device order decides every tie: two devices moving the cursor the same frame each step once, one after the other; two confirms the same frame, the first wins; a cancel is checked before any confirm, so a cancel always beats a confirm race in the same frame (a judgment call the PRD didn't spell out, made for determinism).
- The re-enter rule (a canceled whelp is not ready again just by standing still) lives beside `isReady()` in `src/state/ready.ts` as a small `ReadyState` wrapper (`stepReady()`, `markMustReenter()`), reused by both the HUD's READY badge and the phase's all-ready check, so both read the same value.
- The readiness check runs after this frame's movement, in the same spot `checkDoor()` already checked the door tiles, so the menu opens the instant the last whelp steps into the ready area rather than one frame late.

**Patterns introduced:**
- `src/state/phase.ts`: `GroupPhase`, `allWhelpsReady()`, `stepTrialSelect()` — a multi-device frame reducer pattern, for when several devices must drive one shared menu together instead of one owner (contrast `MenuContext`/`PauseMenu`'s single-owner model).
- `src/config/trials.ts` + `src/state/trials.ts`: the Trials list, one entry (the training ground) until slice 09, checked at startup by `validateTrials()` (unique id, name, description), the same `validate*` convention as every other config table.
- `src/entities/TrialSelect.ts`: a screen-space panel like `PauseMenu`, but a passive view over state the scene owns, not a presses-handling owner.

**Files changed:**
- `src/state/phase.ts` (new), `src/config/trials.ts` (new), `src/state/trials.ts` (new), `src/entities/TrialSelect.ts` (new)
- `src/state/ready.ts` (`ReadyState`, `createReadyState()`, `markMustReenter()`, `stepReady()`)
- `src/scenes/AcademyScene.ts` (group `phase`, `computeReady()`, `openTrialSelect()`/`updateTrialSelect()`/`closeTrialSelect()`, `startTrial()`)
- `src/config/academy.ts`, `src/config/maps.ts` (removed `ACADEMY_DOOR_TILES`/`ACADEMY.doorTiles`: the front door now starts a Trial instead)
- `tests/phase.test.ts` (new), `tests/ready.test.ts` (re-enter rule)
- `package.json` (`test` script)

**Links:** [PRD: Academy and Trials 07](../../docs/prds/completed/academy-and-trials-07-trial-select.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
