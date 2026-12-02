# Persistence 03: Characters — 2026-12-02
**What was built:** The lobby's seat step now chooses among the saved characters, Make a character and Play a guest. A made character is named, given a clan, and saved at once. A chosen character becomes the seat's party member with the seat's device and join colour. A character can be renamed and deleted from the lobby.

**Key decisions:**
- **The seat is a state machine in `state/characters.ts`** (`pick`, `clan`, `ready`, `delete`, `busy`), replacing the clan choice's lock flag. `stepSeat` returns the new seat and an effect (`askName`, `create`, `rename`, `delete`) for the scene to do, so every rule is tested without Phaser and the scene only does the browser and store work.
- **One line per seat, as before.** Left and right cycle the characters, then Make a character, then Play a guest, like the clan choice cycles clans, so the lobby text does not grow with the list.
- **Names are typed with `window.prompt`,** as in slice 02's rename, and checked by `checkName` (the same rules as a record's name). It works on a keyboard and a phone, and no text-entry widget was built. The answer comes back through `named`, which either moves to the clan step or leaves the seat on its choices with a reason.
- **Two seats cannot take one character:** each seat is offered the list with the other seats' characters marked `taken`, and a taken one cannot be taken or deleted. Slice 04 makes it a saved-session rule.
- **A delete is refused while a saved session names the character** (`deleteRefusal`), with the session's name in the reason. If the saved games cannot all be read, it is refused too, since it cannot be known that none names it. No session names a character until slice 04 writes one.
- **A delete names its character by id,** not by cursor, so a list that changes under it never retargets it, and it is refused while another seat has the character. A seat ready on a character that has vanished goes back to its choices at start rather than becoming a guest. A failed or throwing store call never leaves a seat frozen: the seat is put back on its choices with a message.
- **A guest is never written as a character.** It is `createPartyMember` as before, and a game with no characters and no saves plays exactly as it did.
- **A character's chest and gold are its own** (the PRD's open question), as its record holds them.
- **A session still saves every seat as a guest's member,** so a game played with a character saves that whelp inside the session, not by id. Saving progress back to the character and naming it in the session is slice 04.

**Patterns introduced:**
- `state/characters.ts`: `stepSeat`, `joinSeat`, `named`, `seatText`, `createCharacter`, `renameCharacter`, `memberFromCharacter`, `deleteRefusal`.
- `LobbyScene.run`: carries out a seat's effect against the store, renaming the stored record rather than the list's copy.

**Files changed:** `src/state/characters.ts`, `src/scenes/LobbyScene.ts`, `tests/characters.test.ts`.

**Links:** [PRD](../../docs/prds/completed/persistence-03-characters.md), [Persistence 01](2026-12-02-persistence-01-formats-and-browser-store.md), [Persistence 02](2026-12-02-persistence-02-saving-and-resuming.md). The lobby was typechecked and built but not played in a browser. Rename and delete use the previous-tab and next-tab actions, which touch devices have no control for, so a phone cannot rename or delete a character yet.
