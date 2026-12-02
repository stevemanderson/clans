# PRD: Persistence 02: Saving and resuming a session

Status: completed. 2026-12-02
### Problem
A group has to start again every time. Even with a saved format, nothing writes it and nothing reads it back.

### Goal
The group's game is saved when it returns to the Academy, listed on the start screen, and resumed from the list. Trials stay completed, the bestiary stays seen, and the shop keeps its stock.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](persistence.md).

### Product Fit
The second slice of [Persistence](persistence.md). It uses the formats and the browser store from [Formats and a browser store](persistence-01-formats-and-browser-store.md).

### User Journeys Affected
The start screen gains a list of saved sessions beside New game, and the lobby takes a saved session's seats. See the overview's diagram.

### Scope
**In scope**
- Save points: returning to the Academy from a Trial, and leaving from the Academy.
- The saved list on the start screen: name, time, seats and clans, newest first.
- Resuming: the lobby with the seats waiting, a device claiming each, and the Academy opening with the saved state.
- Naming, renaming and deleting a saved session.

**Out of scope**
- Characters (slices 03 and 04). A seat here holds its member as saved.
- Saving in the middle of a Trial.
- Releasing a seat so a group can resume with fewer players.

### Requirements
Copied from the [overview](persistence.md), where the IDs are provisional until built.

- **REQ-PER-6** The group's state is saved when it returns to the Academy from a Trial, and when the group leaves from the Academy. It is not saved during a Trial.
- **REQ-PER-7** The start screen lists saved sessions, newest first, each with its name, when it was saved, how many seats and which clans, and offers New game beside them.
- **REQ-PER-8** Choosing a saved session opens the lobby with its seats waiting. Each joining device takes a seat, by choosing which seat is theirs, and the game starts when every saved seat has a device.
- **REQ-PER-9** A resumed game starts in the Academy with the saved shared state and each seat's member as saved. The Trials completed stay completed, the bestiary stays seen, and the shop keeps its stock.
- **REQ-PER-10** A player can name, rename and delete a saved session from the list, after a confirm for a delete.

The across-the-series requirements in the overview (REQ-PER-19, REQ-PER-20) apply to this slice too.

### Edge Cases & Constraints
- **A Trial that is not finished** when the group leaves is lost, and the group resumes in the Academy.
- **A seat with no device** waits. The game starts only when every saved seat has a device.
- **A save that cannot be kept** (private browsing, a full store) says so, and the game goes on.
- **A delete asks first.**
- **Same-screen play is unchanged** for a group that never saves.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-PER-6 | Tests: the saved record built from a party and the shared state holds each seat and each shared set; saving is refused in a Trial. |
| REQ-PER-7, 10 | By eye: the list shows saved games newest first with their details, and a rename and a delete (after a confirm) work. |
| REQ-PER-8, 9 | By eye: play a Trial, return to the Academy, close the tab, reopen, resume from the list, and find the Trial completed, the gear kept and the shop's stock unchanged. Each device picks its seat. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- Should a seat be releasable, so a group can resume with fewer players? A later slice if needed.

### Where to start
Build after [Formats and a browser store](persistence-01-formats-and-browser-store.md) has merged.
- `src/scenes/LobbyScene.ts`: the first scene (`create`, line 36) starts the Academy with `this.scene.start("AcademyScene", { party, map: ACADEMY })` at line 98. The start screen's list goes before the lobby: a new scene registered in `src/main.ts` (line 21) or a mode of this one.
- `src/scenes/AcademyScene.ts`: `init` (line 302) takes `party`, `completed`, `seen`, `shop`, so a resume passes the saved ones in. `returnToAcademy` and `completeTrial` / `failTrial` (see `references/documents/academy-scene.md`, *Trial flow*) are the save points.
- `src/state/players.ts`: `DeviceId` and `padDevice`, for a device taking a seat. `src/state/clans.ts`: `stepClanChoice` and `clanChoiceText` are the lobby's pure pattern for a slot.
- The saved list's rows are drawn like the Trial select (`src/entities/TrialSelect.ts`).
