# PRD: Clans 01: Clan select

Status: completed. 2026-12-01

### Problem
A player joins in the lobby with a button press and gets the same whelp as everyone else, set apart only by a colour picked by join order.

### Goal
Right after joining, each player picks their whelp's clan in the same lobby screen. The whelp is drawn in its clan's colour.

### Users & Roles
- **Players:** choose Shadow or Drone before the game starts.
- **Designer (Steve):** adds clans to one config table.

### Product Fit
Slice 01 of `clans.md`. Clans have no gameplay effect until slice 02.

### User Journeys Affected
Changes the lobby step (see the series flowchart). Each lobby slot moves through these states:

```mermaid
stateDiagram-v2
    [*] --> Open
    Open --> Choosing: device presses confirm (joins)
    Choosing --> Choosing: left or right changes the clan
    Choosing --> Locked: confirm
    Locked --> Choosing: cancel
    Choosing --> Open: joystick unplugged
    Locked --> Open: joystick unplugged
```

### Scope
**In scope:**
- `src/config/clans.ts`: a table of clans, each with an `id`, a `name`, a body `color` and a `marking` colour. It starts with Shadow (black body, grey markings) and Drone (purple). It is checked at startup: unique ids, and at least one clan.
- In the lobby, a joined slot reads `1  Keyboard  < Shadow >` while choosing, and `1  Keyboard  Shadow (ready)` once locked. A new slot starts on the first clan.
- That device's left and right (the move inputs, by press, not hold) cycle the clans while choosing, wrapping at either end. Confirm locks, and cancel unlocks.
- Start works only once every joined slot is locked. Until then the lobby says "Every player picks a clan".
- A `clan` id on each party member, set by `createParty`.
- The whelp texture uses the clan's body and marking colours, with an outline in the player's join colour. The HUD strip and dorm room keep the join colour.
- The Stats tab shows "Clan: Shadow".

**Out of scope:**
- Clan attributes (slice 02).
- Changing clan after the lobby.
- Clan art beyond colours.

### Requirements
- **REQ-124** Clans are one config table, each with a name and a colour, checked at startup. It starts with Shadow (black and grey) and Drone (purple).
- **REQ-125** After a device joins in the lobby, its slot shows a clan. That device's left and right change it, and its confirm locks it in. Its cancel unlocks it. The game starts only when every joined player has locked a clan. Several players can pick the same clan.
- **REQ-126** A whelp's body takes its clan's colour. Its join colour stays on its outline, its HUD strip and its dorm room, so players stay told apart.
- **REQ-127** The clan is held in the party record, and the Stats tab shows it.

### Edge Cases & Constraints
- **The join press is also confirm.** It joins, and must not lock the clan in the same frame. Locking needs a later press.
- **A joystick unplugged in the lobby** frees its slot and its choice, as now.
- **Black on the dark map:** the Shadow body needs its grey markings and the join-colour outline to read against the ground colour.
- **One player:** the lobby still asks for a clan before Start works.
- **State:** the slot's state and the clan cycling are a plain function (`stepClanChoice`), with unit tests for wrapping, locking, unlocking and the join frame.

### Acceptance Criteria Per Requirement
- **REQ-124:** The lobby offers Shadow and Drone. Duplicate a clan id in config: the game fails at startup and names it.
- **REQ-125:** Join with a joystick: the slot shows `< Shadow >`. Press right: Drone. Press right: Shadow again. Confirm: locked. Press Start with a second device joined but not locked: nothing starts. Lock it too: Start begins the game. Two players lock Shadow: both are Shadow.
- **REQ-126:** In the Academy, a Shadow whelp is dark with grey markings and a Drone whelp is purple, and each has its join-colour outline. Two Shadow whelps are told apart by their outlines and HUD strips.
- **REQ-127:** The Stats tab shows each player's clan. A unit test builds a party with clans and finds them on the members.

### Open Questions
- **Colours:** see the series overview, including Drone against the brute's purple.

### Where to start
- `src/scenes/LobbyScene.ts:9` `interface Entry`: add the clan and the locked flag. `:57` the join loop: add the choice step after it. `:68` the start check: require every slot locked. `:78` `redraw()`: the slot text.
- `src/state/players.ts:31` `canStart()`: take the locked count.
- `src/state/party.ts:22` `createPartyMember()` and `:35` `createParty()`: take the clan.
- `src/entities/Whelp.ts:92`: the texture's outline and body colours. `src/scenes/AcademyScene.ts:909` `addWhelp()` passes the colours in.
- `src/entities/StatsPage.ts:40`: the clan line.
- `src/config/players.ts:22` `WHELP_COLORS`: the join colours, which stay.
