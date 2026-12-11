# PRD: Network play

Status: draft. 2026-12-02

### Problem
Clans is couch co-op only: everyone has to be at one screen. Friends who are somewhere else can't play, and the game's four-whelp cap can only be reached with four controllers in one room.

### Goal
A player starts a session and gets a short session ID. Friends open the game, type the ID and join it from their own browsers. Up to four seats play together, as they do on one screen now. **The host's browser owns the game:** it runs every rule and holds the world, and the session is the host's game. Joiners send their controls and see what the host shows.

### Users & Roles
- **Host:** starts a session, shares its ID, plays in it, and owns its state. If the host leaves, the session ends.
- **Joiner:** types an ID, takes a seat, and plays from their own device. Never runs a rule.
- **Designer (Steve):** needs a later move to a server-run game to stay cheap (see *Design*).

### Product Fit
Same-screen multiplayer already treats every control source as its own seat: a device id, a whelp, a clan, a party member. A remote player is one more kind of device. Lobby, clans, party, menus and the four-whelp cap need no new rule.

This is the first step toward teams that gather for harder Trials. Saving is a separate matter: the Persistence PRD covers couch co-op in the browser, and saving for network play is a later PRD that builds on this one.

### User Journeys Affected
Adds a step before the lobby, and changes the lobby so a seat can be remote.

```mermaid
flowchart TD
    title["Start screen"] --> choice{"Play"}
    choice -->|"Same screen"| lobby["Lobby, as today"]
    choice -->|"Host a session"| host["Relay creates a session: ID shown"]
    choice -->|"Join a session"| enter["Type an ID"]
    host --> lobby
    enter -->|"ID found, seat free"| remote["Lobby on the host's game: take a seat, pick a clan"]
    enter -->|"No such ID, or session full"| refused["Refusal message, stay on the join screen"]
    lobby --> academy["Academy: local and remote whelps together"]
    remote --> academy
```

How the pieces talk. The relay passes messages and knows nothing about the game.

```mermaid
sequenceDiagram
    participant J as Joiner browser
    participant R as Relay
    participant H as Host browser
    H->>R: host
    R-->>H: session ID
    J->>R: join with ID
    R-->>H: a joiner wants a seat
    H-->>R: seat granted
    R-->>J: welcome with seat number
    loop every frame
        J->>R: controls
        R->>H: controls from seat n
        H->>H: run the game
        H->>R: snapshot
        R->>J: snapshot
        J->>J: draw the snapshot
    end
```

A session's life:

```mermaid
stateDiagram-v2
    [*] --> Open: host creates it
    Open --> Open: a joiner takes a seat (up to 4 seats)
    Open --> Closed: host leaves, or host connection lost
    Closed --> [*]
```

### Scope
**In scope (the series)**
- A relay server: creates a session with an ID, joins by ID, and forwards messages between the host and its joiners.
- A host and a join choice on the start screen.
- Remote seats as devices in the lobby, with clan select, up to four seats in all.
- Any mix of seats: a browser may hold several local seats, so two local players and two remote ones is a full session.
- Joiners sending controls and drawing snapshots of the host's game.
- Menus, the Trial select and results for remote seats.
- A joiner leaving mid-session, and the host leaving.

**Out of scope (later work)**
- Saving a session or a character, and rejoining by character. The Persistence PRD covers couch co-op only. Saving for network play, with the player key pair and the relay's store, is its own PRD after this series.
- A server that runs the game, so a session can outlive its host.
- Accounts, logins, friends lists or a public list of sessions.
- Voice or text chat.
- Matchmaking, spectators, or more than four seats.
- Cheat protection against a modified host. A host owns its game.

### Design

**Decided**
- **The host's browser owns the game.** It runs every rule on its own copy of the world. A joiner's browser holds no rules and no authority.
- **Branch and test separately.** This series is built and tried on its own branch before it joins the couch co-op build.
- **The relay is dumb.** It routes messages by session and seat, enforces the four-seat cap and size limits, and runs none of the game.
- **A remote player is a device.** It is a `DeviceId` like `remote:<seat>`, so the party, the lobby and the whelp see no difference.

**Proposed**
- **Transport:** WebSocket, with JSON messages first. The relay follows the one in `uprite-royale` (`server/index.js`: the `ws` package, an Origin check, a size cap and a per-connection rate limit), as a separate small service in the same repo.
- **Session ID:** a short code of unambiguous letters, for example four to six characters, picked at random and checked against live sessions.
- **Rates:** joiners send controls every frame and only when they change, plus a heartbeat. The host sends a snapshot about 20 times a second. The numbers are placeholders to tune on a real connection.
- **A joiner draws from the snapshot only.** It never calls a game rule, and never reads another scene's fields. It does smooth movement between two snapshots.
- **The host's own seats take the same input route as remote ones**, a device read by `InputActions`, so a later server-run game replaces the host and nothing else.
- **A page that is one player's own** (the pause menu with its stats, inventory and skills, the bed, the chest and the shop) is drawn on that player's screen only and does not freeze play: the world keeps running and the player's whelp can still be hit. On one screen these pages covered everyone's view, which is not a problem over a network. **A screen the group decides together** (the Trial select, the countdown and the results) is shared and freezes play for everyone.

**Keeping a later server-run game cheap.** If the game later moves to a Node server, the sessions, the IDs, the seats and the messages stay as they are. Only the host changes. These rules are in the requirements so that move is a smaller job:
- the snapshot is plain, serializable data, with no Phaser object in it
- a joiner knows nothing but the snapshot and its own controls
- everything a later feature draws on a joiner goes in the snapshot, not in a scene field

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. The relay and the join screen come first, so the series can be tried early.

| # | PRD | Adds |
|---|---|---|
| 01 | [The relay](completed/network-play-01-relay.md) | The relay: sessions, IDs, join by ID, the four-seat cap, limits, and a test client |
| 02a | [Host and join](completed/network-play-02a-host-and-join.md) | A mode screen, Host and Join with the session ID, and a waiting screen |
| 02b | [Remote seats](completed/network-play-02b-remote-seats.md) | Remote seats in the lobby with clan select, the shared cap and the start rule |
| 03 | [Controls over the wire](completed/network-play-03-controls-over-the-wire.md) | Controls over the wire: a joiner's input drives its whelp on the host |
| 04a | [Snapshots sent](completed/network-play-04a-snapshots-sent.md) | The snapshot builder, a relay broadcast, and the host sending at a fixed rate, with the size measured |
| 04b | [Snapshots drawn](completed/network-play-04b-snapshots-drawn.md) | A joiner scene that draws the snapshot, smooths it, and shows a connection-lost notice |
| 05a | [The Trial flow](network-play-05a-trial-flow.md) | Ready check, Trial select, countdown and results for remote seats, drawn on the joiner's screen |
| 05b | [Individual pages](network-play-05b-pages.md) | A player's own pause menu, stats, inventory and skills on its own screen, with play running |
| 05c | [Fixtures](network-play-05c-fixtures.md) | The bed, chest and shop as a player's own pages |
| 06 | [Leaving](network-play-06-leaving.md) | Leaving: a joiner drops, a seat frees, the host leaves and the session closes |

### Requirements
Provisional IDs, `REQ-NET-n`, until the series is built.

**Slice 01: The relay**
- **REQ-NET-1** A relay service creates a session on a host's request and returns an ID. The ID is short, unique among live sessions, and not guessable from the previous one.
- **REQ-NET-2** A join with a valid ID adds the joiner to that session and tells the host. An unknown or closed ID is refused with a reason.
- **REQ-NET-3** A session has at most four seats, counted across every browser in it. A join over the cap is refused with the same wording as the local one.
- **REQ-NET-4** The relay forwards a message only within its own session, and only host-to-joiner or joiner-to-host. A joiner never sees another joiner's controls.
- **REQ-NET-5** The relay limits what it accepts: a maximum message size, a rate per connection, and an Origin check. A connection that breaks a limit is dropped.
- **REQ-NET-6** A session closes when its host's connection closes or stops sending a heartbeat, and every joiner is told.

**Slice 02: Host, join and the lobby**
- **REQ-NET-7** The start screen offers Same screen, Host a session and Join a session. Same screen is today's lobby and does not change.
- **REQ-NET-8** Hosting shows the session ID on the lobby, where a player can read it out and copy it.
- **REQ-NET-9** Joining asks for an ID. A refusal shows its reason and keeps the player on the join screen.
- **REQ-NET-10** A joined browser takes one or more seats, as `remote:<seat>` devices. Each picks and locks a clan on its own, exactly as a local seat does, and the host's lobby shows every seat.
- **REQ-NET-11** The four-whelp cap counts local and remote seats together, and the game starts only when every seat has locked a clan.

**Slice 03: Controls over the wire**
- **REQ-NET-12** A joiner sends a seat's controls as data: stick values, which buttons are held, and the fresh presses. It sends nothing about the game.
- **REQ-NET-13** The host validates every controls message: known controls only, stick values clamped to the unit range, and the sender's own seat. Anything else is ignored.
- **REQ-NET-14** The host reads a remote seat's controls as the device `remote:<seat>` through `InputActions`, so the whelp's movement, aim, attack and SKILL behave as for a local device. A seat that stops sending is held at neutral.

**Slice 04: Snapshots**
- **REQ-NET-15** The host builds a snapshot of everything a joiner draws: whelps, creatures, minions, bodies, projectiles, fixtures, the phase and the HUD values. It is plain serializable data with no Phaser object in it.
- **REQ-NET-16** The host sends a snapshot at a fixed rate, and a joiner draws the latest one on the same map, camera and HUD as the host. A joiner runs no game rule.
- **REQ-NET-17** A joiner smooths movement between snapshots, and shows a "connection lost" notice when none has arrived for a set time.

**Slice 05: Menus and Trials**
- **REQ-NET-18** A remote seat can take part in the ready check and confirm the Trial select, countdown and results, and use its own pause menu, bed, chest and shop, with the same rules as a local seat. Each page is drawn on that joiner's screen, driven by its controls.
- **REQ-NET-19** A player's own page does not freeze play and is not shown to the others, except a mark over the whelp whose player has a page open. The group's screens (Trial select, countdown, results) freeze play for everyone. On the host, a local seat's page stays modal on the host's screen once the session has joiners, but freezes nobody; a host with no joiners plays as before.

**Slice 06: Leaving**
- **REQ-NET-20** A joiner who leaves frees its seat. Its whelp leaves the world the way a local one does, and its party member is kept for the rest of the session so the seat can be taken again.
- **REQ-NET-21** When the host leaves, every joiner is told and returned to the start screen with a message. The session is gone: nothing is saved.
- **REQ-NET-22** A joiner who loses its connection can rejoin the same seat within a set time, from the same browser, before the seat is freed.

**Across the series**
- **REQ-NET-23** Every message type, its fields and its limits are listed in one reference document, checked against the code by a test.
- **REQ-NET-24** The rules for the host's world, the validation of controls and the snapshot's shape are pure code with tests. The relay is tested with a scripted client.

### Edge Cases & Constraints
- **Reaching the host.** The game runs at `clans.arbres.home`, on the home network only, and the series targets the home network. Friends outside it can't join until the relay and game are exposed (later work).
- **The host's tab goes to the background.** Browsers slow background tabs, which would slow the game for everyone. The host is warned, and the heartbeat tolerates a slow tab.
- **Two joiners race for the last seat.** The relay decides and refuses the second.
- **The ID is typed wrongly.** The refusal says no such session, and never whether a near match exists.
- **A joiner is far slower than the others.** Its controls arrive late and its picture lags. No one else waits for it.
- **A joiner on a touch screen** uses the existing touch overlay, since a remote seat is a device like any other.
- **Same screen is untouched.** The couch lobby and its tests keep passing, and the game works with no relay at all.
- **Security.** The relay is a new network surface. It holds no personal data, accepts only the messages in REQ-NET-23, and treats every field as untrusted. The host trusts a joiner's controls only after REQ-NET-13. A security audit is mandatory for slice 01 and slice 03.
- **State:** the host's rules, validation and snapshot are pure functions with no Phaser import (stack decision).

### Acceptance Criteria Per Requirement
- **REQ-NET-1 to 6:** a relay test with a scripted client: create, join, a fifth seat refused, a message that never crosses sessions, an oversized message and a flood dropped, and a closed host closing the session.
- **REQ-NET-7 to 11:** by eye on two browsers: host, read the ID, join with it, pick a clan on each, start. A wrong ID and a full session show their refusals. Same screen still works with the relay off.
- **REQ-NET-12 to 14:** tests for validation (clamping, unknown controls, a wrong seat), and by eye: a joiner walks, aims, attacks and uses SKILL on the host's game.
- **REQ-NET-15 to 17:** a test that a snapshot has no function or Phaser object in it and survives a round trip through JSON, and by eye: a joiner sees the same game as the host, smoothly, and the notice when the host is paused.
- **REQ-NET-18 and 19:** by eye: a joiner readies up, picks a Trial and confirms results with play frozen, and uses its pause menu, a bed, a chest and the shop with the world running for the others and a mark over its whelp.
- **REQ-NET-20 to 22:** by eye: a joiner closes its tab and its seat frees; reload within the window and it rejoins; close the host and every joiner returns to the start screen.
- **REQ-NET-23 and 24:** the reference test passes, and `npm test` covers the pure rules.

The series is done when four seats, mixed local and remote, play a Trial from the Academy to the results screen, and the host closing the tab sends the joiners back to the start screen.

### Open Questions
Settled on 2026-12-02, with the choices kept here for the record:
- **Reaching a friend outside the home network.** Decided: the home network is enough for now. Exposing the relay is later work.
- **One player's page no longer freezes everyone.** Decided 2026-12-12: a player's own pages run beside the world over a network, because the one-screen reason (screen space) does not apply. Open: a player in a page is easy prey, so a page may need to close when the whelp is hit.
- **Snapshot rate and where the relay lives.** Decided: about 20 snapshots a second as a starting number to tune, and the relay is a second service in this repo.

Still open:
- **Characters and saved sessions.** Left to a PRD after this series. Until then, a joiner's whelp exists only in the host's session.
