# PRD: Network play 02b: Remote seats in the lobby

Status: draft. 2026-12-10

### Problem
After [Host and join](completed/network-play-02a-host-and-join.md) a joiner is connected but holds a seat it can't use: it has no lobby and can't choose a clan.

### Goal
A joiner's seats appear in the host's lobby as `remote:<seat>` devices. Each picks a sex and a clan as a guest and locks it, as a local seat does. The four-seat cap counts local and remote seats together, and the game starts only when every seat has locked a clan.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The second half of slice 02 of [Network play](network-play.md). It adds the lobby messages the series had not defined. Slice 03 reuses the same `remote:<seat>` device for controls.

### User Journeys Affected
Remote seats in the lobby. See the overview's diagram.

### Scope
**In scope**
- The lobby messages: the host sends the lobby's state, and a joiner sends its seat's choices.
- A lobby screen for a joiner, replacing 02a's waiting screen.
- `remote:<seat>` devices in the host's lobby, each choosing as a guest.
- The cap and the start rule across local and remote seats.
- Starting the game from a hosted lobby, which in this slice still plays only on the host.

**Out of scope**
- Saved characters, Make a character and saved sessions for remote seats. A remote seat is a guest. A later slice can send a character over the wire.
- Controls, snapshots and menus (slices 03 to 05), and rejoining a seat (slice 06).

### Requirements
- **REQ-SEAT-1** A joiner's seats appear in the host's lobby as devices `remote:<seat>` (the relay's seat number), each showing its stage and its choice like a local seat. The host's lobby lists every seat, local and remote, in seat order.
- **REQ-SEAT-2** A joiner's lobby shows its own seats and each one's stage, and lets each choose a sex, then a clan, and lock it, with the same rules and words as a local guest seat. It runs the choice step locally (`stepSeat` over the menu actions) and sends only the seat's choice to the host. The host validates the choice against the same clan and sex tables and ignores one that is not valid, one for a seat the sender does not hold, and one sent after the seat locked.
- **REQ-SEAT-3** The host sends every joiner the lobby's state whenever it changes: each seat's stage, sex and clan, and which seats are the joiner's own. A joiner draws only what it is sent. The state is plain data with no Phaser object, built by a pure function.
- **REQ-SEAT-4** The cap of four whelps counts local and remote seats together. A join the relay would refuse is refused with the same words, and the host's lobby offers only the local seats chosen at hosting.
- **REQ-SEAT-5** The game starts only when every seat, local and remote, has locked a clan. The host's Start does nothing, and says why, while any seat has not locked. Starting builds the party from the locked guests, remote seats included, and closes the session as in 02a.
- **REQ-SEAT-6** A joiner who leaves, or whose connection drops, frees its seats in the lobby (the relay's `seatFreed`), and its party member is not created. The host's lobby shows the seat open again.
- **REQ-SEAT-7** The lobby messages and their limits are added to the message reference, and a test fails when it is stale.

### Edge Cases & Constraints
- **A browser may hold several seats,** so two local and two remote make a full game.
- **A joiner on a touch screen** uses the existing touch overlay for its lobby, as a local seat does.
- **Two seats of one joiner** are driven by its own devices: each seat picks with the joiner's devices as the lobby already steps several devices.
- **A forged message.** A joiner that names another joiner's seat, or sends a clan the table does not know, changes nothing and gets no state back that it was not already due.
- **Same screen is untouched,** and the couch lobby's tests keep passing.
- **Security.** Every lobby message is untrusted input. The host checks the sender's seat from the relay's `fromSeat` tag and never from a field in the message.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-SEAT-1, 3 | Test: the pure lobby-state function lists local then remote seats in order, and a joiner's copy marks its own seats. |
| REQ-SEAT-2 | Test: a valid choice is taken, and a wrong seat, an unknown clan and a late choice are each ignored. By eye on two browsers: pick on each and see both in the host's lobby. |
| REQ-SEAT-4, 5 | Test: the cap counts both kinds, and Start is refused until every seat is locked. By eye: two local and two remote start a game. |
| REQ-SEAT-6 | Test against the real relay: a joiner closing frees its seats and the host's lobby shows them open. |
| REQ-SEAT-7 | The message reference lists the lobby messages, and the staleness test covers it. |
| All | `npm test` and `npm run build` pass, and same-screen play is unchanged. |

### Open Questions
- The lobby messages travel as the `payload` of the relay's `message` and `forward` frames. Their names and fields are the builder's to choose, and the reference records them.

### Where to start
Build after [Host and join](completed/network-play-02a-host-and-join.md) has merged.
- `src/state/characters.ts`: `stepSeat` and `SeatState` (the stages `pick`, `sex`, `clan`, `ready`) are pure. A remote seat starts at the guest path and reuses them unchanged on the joiner's side.
- `src/scenes/LobbyScene.ts`: `joined: Entry[]` and the per-device loop in `stepLobby` (line 106 on). A remote seat is an `Entry` whose `device` is `remote:<seat>` and whose `seat` is set from the joiner's message, not stepped here.
- `src/state/players.ts:9` (`DeviceId`, `padDevice`): add `remoteDevice(seat)` in the same shape.
- `src/net/` from 02a for the client, and `references/documents/network-messages.md` (generated from `src/relay/relay-doc.ts`) for the reference.
