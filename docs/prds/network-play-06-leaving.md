# PRD: Network play 06: Leaving

Status: draft. 2026-12-02

### Problem
Real connections drop. Without rules for leaving, a closed tab freezes the game or strands the others.

### Goal
A joiner who leaves frees its seat and can take it again, a joiner who drops can rejoin the same seat for a short time, and when the host leaves every joiner is told and sent back to the start screen.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The last slice of [Network play](network-play.md). It makes the series safe to play with real connections.

### User Journeys Affected
A joiner or host closing the tab, or losing the connection, ends cleanly instead of freezing.

### Scope
**In scope**
- A joiner leaving: its whelp leaves the world as a local one does, and its party member is kept for the rest of the session.
- Rejoining the same seat from the same browser within a set time.
- The host leaving: every joiner is told and returned to the start screen with a message, and the session is gone.
- A page open by a seat that leaves is closed.

**Out of scope**
- Saving a session so it outlives its host. That is the later network saving PRD.
- Taking over as host.

### Requirements
Copied from the [overview](network-play.md), where the IDs are provisional until built.

- **REQ-NET-20** A joiner who leaves frees its seat. Its whelp leaves the world the way a local one does, and its party member is kept for the rest of the session so the seat can be taken again.
- **REQ-NET-21** When the host leaves, every joiner is told and returned to the start screen with a message. The session is gone: nothing is saved.
- **REQ-NET-22** A joiner who loses its connection can rejoin the same seat within a set time, from the same browser, before the seat is freed.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **A joiner drops with a page open.** The page closes and play resumes.
- **A seat freed and then taken by someone else** gets a fresh party member, and the old one is dropped.
- **Two joiners claim a rejoin.** The first wins, matched by a token the browser keeps.
- **The host's tab sleeps.** The heartbeat's tolerance decides whether that counts as leaving.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-NET-20 | By eye: a joiner closes its tab, its seat frees, its whelp leaves, and it can take the seat again. |
| REQ-NET-21 | By eye: the host closes its tab, and every joiner returns to the start screen with a message. |
| REQ-NET-22 | By eye: a joiner reloads within the window and takes its seat back; after the window it cannot. |
| All | `npm test` and `npm run build` pass. The series is done when four seats, local and remote mixed, play a Trial from the Academy to the results, and the host closing the tab sends the joiners home. |

### Open Questions
- The rejoin window's length is to tune.

### Where to start
Build after [Menus and Trials](network-play-05-menus-and-trials.md) has merged.
- `src/scenes/AcademyScene.ts`: `addWhelp` and the party-member and HUD-strip lists (`hudStrips`, `players`, `whelps`, see `create`, line 318) are what a leaving seat removes from. `respawnWhelp` (line 1451) is the closest existing removal of a whelp from play.
- `src/state/party.ts`: `findMember` and the party list, so a freed seat keeps its member.
- The relay's close and heartbeat rules from slice 01 (`server/index.js`) carry the host-left message.
- `src/net/`: the rejoin token and the connection-lost handling.
