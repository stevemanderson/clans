# PRD: Persistence

Status: draft. 2026-12-02

### Problem
Nothing is saved. Close the tab and the whole game is gone: the group's progress, every whelp's level and gear, which Trials were beaten. A player can't carry a whelp they built into another game, and a group can't stop for the night and come back.

### Goal
Two levels of saving, both in the browser, for couch co-op:
1. **A saved game session.** The group's game (who is in it, which Trials are done, the shop, the bestiary) is saved, appears in a list, and is resumed from where it was.
2. **A character.** A player makes a named whelp that is theirs, with its clan, level, stats and gear, and chooses it at the start of a game. The same character can be played in more than one session.

### Users & Roles
- **A group that plays over several evenings on one screen:** resumes the same game.
- **A player with a favourite whelp:** brings it to a new group's game on the same browser.
- **Designer (Steve):** needs saved data to survive game updates, and the design to allow harder games later.

### Product Fit
Follows the party record, which already holds everything a whelp has outside any scene ([Academy and Trials 01](completed/academy-and-trials-01-party-state.md)), and the group's Trial, shop and bestiary state that rides through scene data. Those records become what is saved. It needs no server, as the game has none for same-screen play.

**Network play is not part of this PRD.** When [Network play](network-play.md) is built, saving there is a separate PRD: sessions and characters kept on the relay, and a player identified by a public and private key pair with a handshake, with no login. This PRD keeps its saved formats plain and versioned so that PRD can reuse them.

### User Journeys Affected
The start screen gains saved sessions. The lobby changes from a fresh whelp and a clan choice to a character choice.

```mermaid
flowchart TD
    start["Start screen"] --> new["New game"]
    start --> resume["Resume a saved game: pick from a list"]
    new --> lobby["Lobby: each seat picks a character, or makes one, or plays a guest"]
    resume --> lobby
    lobby --> academy["Academy"]
    academy --> save["Saved when the group returns to the Academy and when it leaves"]
    save --> chars["Each seat's character is saved too"]
```

What is saved:

```mermaid
erDiagram
    SESSION ||--|{ SEAT : "has up to four"
    SEAT }o--o| CHARACTER : "plays as, or is a guest"
    SESSION {
        string id
        string name
        number savedAt
        number version
        string difficulty
    }
    SEAT {
        number seat
        string characterId
    }
    CHARACTER {
        string id
        string name
        string clan
        number level
        number gold
        number version
    }
```

A session holds the group's shared state: Trials completed, bestiary seen, the shop, and who sat where. A character holds what is the player's own: name, clan, stats, inventory, chest, gold and skill.

### Scope
**In scope (the series)**
- A saved format, versioned and validated, for a session and for a character.
- Saving a session, a list of saved sessions on the start screen, and resuming one.
- Characters: make one with a name, list them, choose one for a seat in the lobby, and save its progress back after a play.
- A character in several sessions.
- Saving to the browser only. No server, no key pair, no login.

**Out of scope (later work)**
- Saving for network play: sessions and characters on the relay, and the key pair and handshake that identify a player. That is its own PRD, after Network play.
- Cheat protection. A save in the browser can be edited by the person who owns it, and that is fine for a game among friends.
- Moving saves to another browser or device, other than an export and import if one is added (see Open Questions).
- Difficulty tiers and harder Trials. The design leaves room (see Design) but this series adds none.
- Saving mid-Trial. A Trial that is not finished when the group leaves is lost, and the group resumes at the Academy.

### Design

**Decided**
- **Couch co-op, in the browser, for now.** Network play gets its own saving PRD.
- **Two levels:** the session is the group's, and a character is the player's.
- **A character can join several sessions.** The design must leave room for that to make a player too strong, and for games and Trials built for strong teams.

**Proposed**
- **The saved format is plain data, with a version number.** Loading an older version runs a step that upgrades it, so a game update never loses a save. A file that fails validation is refused with a reason and never half-loaded.
- **The store is one interface.** The game saves through load, save, list and remove. There is one store now, the browser's. Network play's saving can add a second behind the same interface.
- **Saving happens at safe points:** when the group returns to the Academy, whether from a completed or a failed Trial, and when the group leaves from the Academy. It is not saved in a Trial.
- **A character is a whelp without a seat.** It is the party record's own fields (clan, skill, stats, inventory, chest, gold) plus a name and an id. A seat's device and colour belong to the session, not the character.
- **A session's seats name characters.** A seat with a character saves back to it. A seat playing a guest is saved in the session itself, and is not a character.
- **The last save wins.** Two tabs on one browser could save the same character. The game does not lock it, and the later save is kept. A lock is only needed if that proves a problem.
- **Room for harder games.** A session record carries a `difficulty` field, with one value to start, and a character's level is in its record, so a later PRD can make creatures scale with it, make level-limited sessions, or add Trials meant for strong teams, with no change to the saved format.
- **Storage is IndexedDB,** or local storage if it is blocked. A blocked or full store gives a message and never stops the game.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build.

| # | PRD | Adds |
|---|---|---|
| 01 | [Formats and a browser store](persistence-01-formats-and-browser-store.md) | The saved formats for a session and a character: a version, a validator, an upgrader, and the browser store |
| 02 | [Saving and resuming a session](persistence-02-saving-and-resuming.md) | Saving and resuming a session: save points, a saved list on the start screen, resume into the Academy |
| 03 | [Characters](persistence-03-characters.md) | Characters: make, name, list and choose in the lobby, with guests still possible |
| 04 | [Characters in sessions](persistence-04-characters-in-sessions.md) | Characters in sessions: progress saved back, and a character used in more than one session |

### Requirements
Provisional IDs, `REQ-PER-n`, until built.

**Slice 01: Formats and a browser store**
- **REQ-PER-1** A session record holds an id, a name, the time saved, a format version and a difficulty, plus the group's shared state: the completed Trials, the bestiary seen set, the shop, and one entry per seat with its clan, its join colour index and either a character id or a guest's member.
- **REQ-PER-2** A character record holds an id, a name, a format version, and a whelp's own state: clan, skill, stats, inventory, chest and gold.
- **REQ-PER-3** Loading checks every field against the game's own tables. An unknown clan, item, skill, Trial or type, a number out of range, a name that is too long, or an unknown version is refused with a reason that names the field, and nothing is loaded.
- **REQ-PER-4** A record with an older version is upgraded step by step to the current one before it is checked. A newer version than the game knows is refused.
- **REQ-PER-5** A store has load, save, list and remove. The browser store keeps records in IndexedDB, or local storage if it is blocked, and a blocked or full store gives a message and never stops the game.

**Slice 02: Saving and resuming a session**
- **REQ-PER-6** The group's state is saved when it returns to the Academy from a Trial, and when the group leaves from the Academy. It is not saved during a Trial.
- **REQ-PER-7** The start screen lists saved sessions, newest first, each with its name, when it was saved, how many seats and which clans, and offers New game beside them.
- **REQ-PER-8** Choosing a saved session opens the lobby with its seats waiting. Each joining device takes a seat, by choosing which seat is theirs, and the game starts when every saved seat has a device.
- **REQ-PER-9** A resumed game starts in the Academy with the saved shared state and each seat's member as saved. The Trials completed stay completed, the bestiary stays seen, and the shop keeps its stock.
- **REQ-PER-10** A player can name, rename and delete a saved session from the list, after a confirm for a delete.

**Slice 03: Characters**
- **REQ-PER-11** The lobby shows each joined seat the saved characters, beside Make a character and Play a guest. A character is shown with its name, clan and level.
- **REQ-PER-12** Making a character asks for a name and a clan, within a length limit and with no markup, and creates a whelp as the game does today. It is saved at once.
- **REQ-PER-13** The chosen character becomes the seat's party member, with the seat's device and colour from the lobby. A guest is a fresh whelp with a clan choice, as today, and is not saved as a character.
- **REQ-PER-14** A character can be renamed and deleted from the list, after a confirm for a delete. A character that a saved session names can't be deleted while it does, and the reason is shown.

**Slice 04: Characters in sessions**
- **REQ-PER-15** After a Trial, and when the group leaves, each seat's member is saved back to its character, so its level, gear and gold are kept.
- **REQ-PER-16** The same character can be chosen in a new game or in a different saved session. The latest save is the one kept.
- **REQ-PER-17** Two seats in one game can't choose the same character. The second is refused with a reason.
- **REQ-PER-18** A resumed session whose seat's character was deleted or changed since still starts. The seat takes the character as it is now, or, if it is gone, asks for a character or a guest.

**Across the series**
- **REQ-PER-19** The formats, validation, upgrade steps and the save and resume rules are pure code with tests.
- **REQ-PER-20** A reference document lists every saved field, its limits and the version history, and a test fails when it is stale.

### Edge Cases & Constraints
- **The browser's storage is cleared.** Everything saved is lost. This is the cost of no server, and an export is an open question.
- **A save is made while a device has dropped out.** A seat with no device is kept with its member and waits for one on the next resume.
- **A saved game is resumed with fewer players.** The game starts only when every saved seat has a device. A seat can be released, which keeps its character and lets the session carry on without it. This is for a later slice if needed.
- **A game update changes the tables.** An item or Trial removed from the game fails REQ-PER-3 for a save that holds it. The upgrader maps it to a replacement, or removes it, so a save is not refused over one item.
- **A name is rude or injects text.** Names are drawn as plain text and never as markup, and limited in length. Moderating names is not in scope.
- **A character is much stronger than the others.** The series does not stop it. Level and gear are in the record, so a later PRD can scale creatures, limit levels or add harder games.
- **Two tabs.** Both can save. The last save wins (see Design).
- **Private browsing.** Storage may not last past the window. The game says so when a save can't be kept, and plays on.
- **Same-screen play is unchanged** for a group that never saves: New game and a guest behave as the game does now.
- **Security and privacy.** Saved data stays in the player's browser and is never sent anywhere. A save is loaded as untrusted data and checked field by field, because a person can edit one.
- **State:** records, validation, upgrades and the save and resume rules are plain functions with no Phaser import (stack decision).

### Acceptance Criteria Per Requirement
- **REQ-PER-1 to 5:** tests for a good record, one wrong field at a time (each refused with the field named), an upgrade from an older version, a newer version refused, and a blocked store.
- **REQ-PER-6 to 10:** by eye: play a Trial, return to the Academy, close the tab, reopen, resume from the list, and find the Trial completed, the gear kept and the shop's stock unchanged. A delete asks first.
- **REQ-PER-11 to 14:** by eye: make a character, start a game with it, and see its name, clan and level. A guest still works, and a character a session names can't be deleted.
- **REQ-PER-15 to 18:** tests for save-back, the same character in two sessions, two seats refused one character, and a resume after a character was deleted. By eye: level a character in one game, then find it levelled in the lobby.
- **REQ-PER-19 and 20:** `npm test` covers the pure rules, and the reference test passes.

The series is done when a group of two plays a Trial with two named characters, closes the browser, resumes the same game from the list the next day, and one of the characters then joins a different group's new game with its level and gear kept.

### Open Questions
- **Losing the browser's storage.** Should the series include an export of a character or session to a file, and an import? It would also help move between browsers. It is left out for now.
- **A stronger character in a weaker game.** The design allows it. Should a session set a level range, should creatures scale with the strongest whelp, or should it stay the group's choice?
- **Harder games.** The idea of more Trials, much harder ones, and teams that come together for them is left to a later PRD. Does it want a difficulty setting on the session, or on the Trial?
- **What a character keeps.** This draft keeps all of a whelp's state (stats, gear, chest, gold). Is the chest and gold per character, or shared in the session?
- **Saving for network play.** A later PRD, after Network play, for the relay's store and the key pair. It should reuse the formats here.
- **Numbers** (how many characters, name length) are to settle at build time.
