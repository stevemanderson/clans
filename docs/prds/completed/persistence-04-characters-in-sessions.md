# PRD: Persistence 04: Characters in sessions

Status: completed. 2026-12-02
### Problem
A character made in the lobby stays as it was made. Its level and gear are lost with the game, so it cannot grow across sessions.

### Goal
After a Trial, and when the group leaves, each seat's member is saved back to its character. The same character can be chosen in a new game or a different saved session, and arrives as it left.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](persistence.md).

### Product Fit
The last slice of [Persistence](persistence.md). It joins the save points from slice 02 to the characters from slice 03.

### User Journeys Affected
No new screen. A character's level, gear and gold now carry from one game to the next.

### Scope
**In scope**
- Saving each seat's member back to its character at the same save points as the session.
- The same character in a new game or a different saved session.
- Two seats in one game refused the same character.
- A resume whose seat's character was deleted or changed.

**Out of scope**
- Locking a character against two tabs. The last save wins.
- Scaling creatures or limiting levels for a strong character, which a later PRD may do.
- Characters on the relay.

### Requirements
Copied from the [overview](persistence.md), where the IDs are provisional until built.

- **REQ-PER-15** After a Trial, and when the group leaves, each seat's member is saved back to its character, so its level, gear and gold are kept.
- **REQ-PER-16** The same character can be chosen in a new game or in a different saved session. The latest save is the one kept.
- **REQ-PER-17** Two seats in one game can't choose the same character. The second is refused with a reason.
- **REQ-PER-18** A resumed session whose seat's character was deleted or changed since still starts. The seat takes the character as it is now, or, if it is gone, asks for a character or a guest.

The across-the-series requirements in the overview (REQ-PER-19, REQ-PER-20) apply to this slice too.

### Edge Cases & Constraints
- **Last save wins.** Two tabs on one browser may save the same character, and the later save is kept.
- **A character deleted since a session was saved.** The seat asks for a character or a guest.
- **A character changed since** (levelled in another game): the seat takes it as it is now.
- **A guest seat** is saved in the session and not as a character.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-PER-15 | Tests: a member saved back to its character keeps its level, gear and gold. |
| REQ-PER-16 | Tests: one character chosen in two sessions gets the latest save. |
| REQ-PER-17 | Tests: a second seat choosing a character already chosen is refused with a reason. |
| REQ-PER-18 | Tests: a resume with a deleted or changed character starts, with the seat asking or taking the new state. |
| All | `npm test` and `npm run build` pass. By eye: level a character in one game, then find it levelled in the lobby and in a different group's game. |

### Open Questions
- A lock for two tabs is only needed if last-save-wins proves a problem.

### Where to start
Build after [Characters](persistence-03-characters.md) has merged.
- `src/scenes/AcademyScene.ts`: the save points from slice 02 (`returnToAcademy`, `completeTrial`, `failTrial`, and the group leaving) also write each seat's character. The party member lives in `this.party`.
- `src/state/save.ts` (slice 01) gets a pure `memberToCharacter` and `characterToMember`, tested for a round trip.
- `src/scenes/LobbyScene.ts`: the character list refuses one already chosen by another seat.
- `tests/save.test.ts` and `tests/party.test.ts` for the patterns.
