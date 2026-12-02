# PRD: Persistence 03: Characters

Status: completed. 2026-12-02
### Problem
Every game starts with a fresh whelp. A player cannot make one that is theirs and bring it back.

### Goal
A player makes a named character, sees their characters in the lobby, and chooses one for their seat. A guest, a fresh whelp with a clan choice, is still there.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](persistence.md).

### Product Fit
The third slice of [Persistence](persistence.md). It uses the character record and the browser store from slice 01.

### User Journeys Affected
The lobby's seat step changes from a clan choice to a choice of a character, Make a character, or Play a guest.

### Scope
**In scope**
- The lobby's character list, beside Make a character and Play a guest.
- Making a character with a name and a clan, saved at once.
- Renaming and deleting a character, and the rule that stops deleting one a saved session names.
- The chosen character becoming the seat's party member.

**Out of scope**
- Saving a character's progress back after play (slice 04).
- Characters on the relay, and the key pair, which are a later PRD.

### Requirements
Copied from the [overview](persistence.md), where the IDs are provisional until built.

- **REQ-PER-11** The lobby shows each joined seat the saved characters, beside Make a character and Play a guest. A character is shown with its name, clan and level.
- **REQ-PER-12** Making a character asks for a name and a clan, within a length limit and with no markup, and creates a whelp as the game does today. It is saved at once.
- **REQ-PER-13** The chosen character becomes the seat's party member, with the seat's device and colour from the lobby. A guest is a fresh whelp with a clan choice, as today, and is not saved as a character.
- **REQ-PER-14** A character can be renamed and deleted from the list, after a confirm for a delete. A character that a saved session names can't be deleted while it does, and the reason is shown.

The across-the-series requirements in the overview (REQ-PER-19, REQ-PER-20) apply to this slice too.

### Edge Cases & Constraints
- **A guest** is a fresh whelp as today, and is not kept.
- **A character a saved session names** can't be deleted, and the reason is shown.
- **Names** are plain text, limited in length, and drawn as text, never markup.
- **Two seats can't choose the same character** (slice 04 makes it a rule with tests).

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-PER-11 | By eye: the lobby shows each seat the characters with name, clan and level, beside Make a character and Play a guest. |
| REQ-PER-12 | Tests: a name over the limit or with markup is refused; a made character is saved. |
| REQ-PER-13 | Tests: a chosen character becomes a party member with the seat's device and colour; a guest is not saved. |
| REQ-PER-14 | Tests: a rename and a delete, and a delete refused for a character a session names, with a reason. |
| All | `npm test` and `npm run build` pass. By eye: make a character, start a game with it, see its name, clan and level. |

### Open Questions
- Is the chest and gold per character, or shared in the session? Per character here.

### Where to start
Build after [Saving and resuming a session](persistence-02-saving-and-resuming.md) has merged.
- `src/scenes/LobbyScene.ts`: each device's slot is stepped by `stepClanChoice` (`src/state/clans.ts`, called at lines 73 and 77) and the party is built at line 98. Extend the slot's states to choose a character, make one, or play a guest.
- `src/state/party.ts`: `createPartyMember` (line 38) takes a clan and returns a fresh member. A character becomes a member by copying its own fields and taking the seat's device and colour.
- The character record, store and checks are from slice 01 (`src/state/save.ts`, `src/storage/browserStore.ts`).
- A name is typed on a keyboard, pad or touch screen: check how the game takes text today (it may not), and keep the first version simple, such as a name picked from a short list or built letter by letter.
