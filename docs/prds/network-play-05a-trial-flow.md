# PRD: Network play 05a: The Trial flow

Status: draft. 2026-12-12

### Problem
A joiner can walk, fight and see the host's world, but it cannot take part in starting a Trial. The group's ready check, the Trial select, the countdown and the results all happen on the host's screen and are driven by the host's buttons. A joiner's menu buttons are never read, and its screen shows a frozen world with nothing on it.

### Goal
A joiner readies up by walking into the ready area, picks a Trial, can cancel the countdown, and dismisses the results, all from its own screen and its own controls. Each of those screens is drawn on the joiner's browser, from the host's state.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The fifth slice of [Network play](network-play.md), split in three by decision (2026-12-12): this slice is the Trial flow, [05b](network-play-05b-pages.md) the individual pages (pause menu, stats, inventory), and [05c](network-play-05c-fixtures.md) the bed, chest and shop. The Trial flow comes first because a joiner cannot start a Trial without it. These screens are the group's, picked together, so they stay shared and freeze the world for everyone, unlike the individual pages of 05b.

### User Journeys Affected
The Academy-to-Trial-and-back journey for a remote seat. It follows the same steps as a local one.

### Scope
**In scope**
- A remote seat's controls read as menu actions on the host while a Trial-flow screen is open: the stick steps the cursor, attack confirms, skill cancels.
- The host's snapshot carries the open screen's state, and the joiner draws it with the same views the host uses: the Trial select list with its cursor and completed marks, the countdown, and the results and failed screens.
- The ready check for remote seats. It already works from the whelp's position, and this slice shows it on the joiner's screen as the strips' ready marks.
- The joiner's world is frozen while a screen is open, as the host's is, and the joiner's own controls still go to the host.

**Out of scope**
- The pause menu, bed, chest and shop, which are each player's own pages (05b, 05c).
- A time limit on a screen held open.
- Leaving and rejoining (slice 06).

### Requirements
Taken from [REQ-NET-18 and 19](network-play.md); the IDs here are the ones this slice is checked by.

- **REQ-TRIAL-1** While a Trial-flow screen is open on the host (Trial select, countdown, results or failed), a remote seat's controls are read as menu actions: its stick steps up, down, left and right once each time it is pushed past a threshold from rest, attack is confirm and skill is cancel. In play they are still only movement, attack and skill.
- **REQ-TRIAL-2** The same rules as a local seat apply, because they are the same code: any seat's cancel closes the Trial select or the countdown and that seat must leave and re-enter the ready area, the first confirm picks, and any seat's confirm dismisses the results.
- **REQ-TRIAL-3** The snapshot carries the open screen as `page`, or `null` in play. A Trial select carries the cursor and which Trials are completed, a countdown the Trial and the seconds left, and the results and failed screens the run summary text.
- **REQ-TRIAL-4** The joiner draws `page` with the host's own views (`TrialSelect`, `ResultsScreen`), built from the game's own Trial table. It trusts nothing in it: a Trial is found by id in the table, the cursor and the seconds are clamped, and the summary's strings are printable text, capped in length and count.
- **REQ-TRIAL-5** The ready marks of every seat show on every seat's HUD strip, so a joiner sees who is ready, and the Trial select opens on its screen when the last seat is ready.
- **REQ-TRIAL-6** When the host's map changes (a Trial starts, or the group returns to the Academy) the joiner follows, with its controls still going to the host and no seat lost.

### Edge Cases & Constraints
- **A joiner's stick held at the moment a screen opens** does not step the cursor: a step needs a return to rest first.
- **Two seats confirming in one frame** pick the first in party order, as locally.
- **A joiner that holds cancel** closes the Trial select once; the must-leave-and-re-enter rule stops it re-opening at once.
- **A snapshot too large with a page in it.** A page is small (a Trial list is about 300 bytes, a results summary about 400), and the size guard still cuts the world's lists first, never the page.
- **Stale or hostile page.** A page for a Trial that is not in the table, a cursor out of range or text with control characters is drawn as no page.
- **Snapshots stay one message.** The page rides in the snapshot; there is no new message type.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-TRIAL-1 | Tests: a stick step fires once per push from rest and not while held; attack and skill give confirm and cancel; a seat's frame in play has no menu actions. |
| REQ-TRIAL-2 | Tests with a remote device in the existing Trial select, countdown and results rules. By eye: a joiner cancels, and must re-enter the area. |
| REQ-TRIAL-3 | Tests: the snapshot with each kind of page builds and parses back, and one with a bad page is refused. The reference document is regenerated and its test passes. |
| REQ-TRIAL-4 | Tests: the draw plan drops an unknown Trial, clamps the cursor and seconds, and cleans summary text. By eye: the joiner's screens look like the host's. |
| REQ-TRIAL-5 | By eye: marks show on all strips on both screens. |
| REQ-TRIAL-6 | By eye: a joiner follows into a Trial and back, and keeps controlling its whelp. |
| All | `npm test`, `npm run build` and `npm run relay:build` pass. |

### Open Questions
- Should the countdown say which seat cancelled it? Local play does not.

### Where to start
Build after [Snapshots drawn](completed/network-play-04b-snapshots-drawn.md) has merged.
- **Menu actions from controls:** `src/state/netInput.ts` (`RemoteInputs`, `CONTROL_BUTTONS` and its comment that menu buttons are never read) and `src/input/InputActions.ts` line 229 where a remote device's frame is built. Add a pure stepper beside `PressKeeper` and give the frame `confirm`, `cancel`, `up` and `down` in `pressed`, only while the host says a screen is open.
- **The host's screens:** `AcademyScene.openTrialSelect`, `updateTrialSelect`, `openCountdown`, `updateCountdown`, `showResults`, `updateResults` and `worldView`. They read `menuPresses(frame)`, so no rule changes.
- **The page on the wire:** `src/state/snapshot.ts` (`Snapshot`, `WorldView`, `buildSnapshot`, `parseSnapshot`, `fitSnapshot`, `SNAPSHOT_MESSAGE_DOCS`), then `npm run relay:doc`.
- **The joiner:** `src/state/drawPlan.ts` (`planFrame`, which already checks every name) and `src/scenes/RemoteScene.ts`. `src/entities/TrialSelect.ts` and `ResultsScreen.ts` are plain views built from the Trial table, and `AcademyScene.create` shows how they are laid out on the HUD camera.
