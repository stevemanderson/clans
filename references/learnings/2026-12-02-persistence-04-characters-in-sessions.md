# Persistence 04: Characters in sessions — 2026-12-02
**What was built:** A seat that plays a character is saved in the session by the character's id, and its whelp is saved back to the character at the same save points as the session. The same character can be chosen in a new game or in a different saved session and arrives as it left. A resume takes each character as it is stored now, and a seat whose character is gone chooses a character or a guest.

**Key decisions:**
- **`PartyMember.characterId` is optional,** set by `memberFromCharacter` and absent for a guest. It rides with the member through scene data, so `buildSession` writes a character seat as `{ clan, colorIndex, characterId }` and a guest seat with its whelp, with no other change to the saved format and no version bump.
- **A write-back is a read-modify-write of the stored record** (`saveMembersBack`, `memberToCharacter`): the stored record gives the id, name and clan, and the member's whelp state is written over it. A rename made in another tab or the lobby since the game began is kept, and the latest save wins (REQ-PER-16). A deleted character is reported with a message and skipped, so the game goes on.
- **The save is one function, `AcademyScene.saveGroup`:** the session is written, then each character seat's whelp is written back. A downed whelp is saved at full HP in both. The save points are unchanged from slice 02.
- **A resume reads the characters when its seats are all claimed.** `resumeSession` gives one member per seat, or `null` for a seat whose character is gone. A seat that plays a character takes it as stored now, in the seat's saved join colour, so a character levelled in another game arrives levelled.
- **A gone character's seat asks, on its own device,** using the same `stepSeat` machine as a new game (`LobbyScene.updateReplacing`): a character not held by another seat, Make a character, or Play a guest. The game starts when every such seat is ready. The other seats wait as resumed.
- **A character that cannot be read is not a character that is gone.** If the list failed or a record would not load, a resume that names characters refuses to start ("try again") instead of replacing the seat, since a guest in its place would cut the session's link to the character for good. A device unplugged while seats choose replacements resets the claims.
- **Saves run one at a time** through a queue in `AcademyScene`, so a slow save never lands over a newer one, and the session's and the characters' problems are reported together.
- **Known gaps:** a guest chosen for a replaced seat may be in a different clan from the one saved. Two tabs on one character: the later save wins without a warning.
- **Two seats cannot play one character, and the second is told why:** the lobby marks a character `taken` (including the characters a resumed session's other seats hold), and a confirm on one sets "<name> is already in another seat." The session validator also refuses a session that names one character twice.

**Patterns introduced:**
- `state/saveBack.ts`: `saveMembersBack(store, members)`, pure over an injected store.
- `memberToCharacter` in `state/characters.ts`, beside `memberFromCharacter`, which now sets `characterId`.
- `Resumed.seats` (`PartyMember | null`) replaces `Resumed.party`.

**Files changed:** `src/state/party.ts`, `characters.ts`, `session.ts`, `saveBack.ts`, `src/scenes/AcademyScene.ts`, `LobbyScene.ts`, `tests/save-back.test.ts`, `session.test.ts`, `characters.test.ts`.

**Links:** [PRD](../../docs/prds/completed/persistence-04-characters-in-sessions.md), [Persistence 03](2026-12-02-persistence-03-characters.md). Last save wins; no lock for two tabs. The lobby and the Academy were typechecked and built but not played in a browser.
