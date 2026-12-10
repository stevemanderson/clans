# PRD: Relay core

Status: completed

### Problem
Network play ([overview](../network-play.md)) needs a relay that creates sessions, seats up to four players, forwards messages between a host and its joiners, and protects itself. The rules are the part most likely to hide bugs, and they can be written and tested with no sockets at all.

### Goal
The relay's rules as plain TypeScript with no I/O: given a connection event, the clock and a random source, it returns what to send and whom to drop. A later slice puts WebSockets in front of it.

### Users & Roles
- The **designer (Steve)**, who will build the socket layer on top of this.

### Scope
**In scope**
- `src/relay/core.ts`: the relay's rules, as functions or a class with no I/O.
- A test suite in `tests/` that drives it with a fake clock and a fake random source.
- A generated reference of the relay's messages and limits, and a test that fails when it is stale.

**Out of scope**
- Sockets, the `ws` package, a Dockerfile, nginx and deployment.
- Anything in the game: `src/scenes`, `src/entities`, the start screen or the lobby.
- Game messages. The relay forwards payloads untouched and knows no game rules.
- Saving. Sessions live in memory only.
- New dependencies. `package.json` changes only by one new script (REQ-RELAY-8).

### Requirements
- **REQ-RELAY-1** A host creates a session and gets an ID. The ID is 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, chosen only from the injected random source (never a counter), and unique among live sessions: a collision is retried.
- **REQ-RELAY-2** A joiner who gives a live ID is added to that session, and the host is told which seats the joiner took. An unknown ID, a closed session and an ID one character off a live one are all refused with the same reason, exactly `No such session`.
- **REQ-RELAY-3** A session has at most four seats in total. The host claims its local seats when it creates the session and each joiner claims its seats when it joins (1 to 4 each). A join that would pass four is refused with `The party is full` and changes nothing. When two joiners race for the last seat, the one handled first gets it and the second is refused.
- **REQ-RELAY-4** The host's messages go to a named seat's connection. A joiner's messages go only to the host, tagged with the joiner's first seat. A joiner never reaches another joiner or another session, whatever fields its message carries. A host message naming a seat that is not in its own session is refused with an error to the host and sent to nobody.
- **REQ-RELAY-5** The relay limits every connection: a maximum message size (default 4096 bytes), a rate (default 60 messages in any 1000 ms window), and an allowed-origins list given in its config. A connection from an origin not on the list is refused, and an empty list refuses every origin. A connection that sends an oversized message or breaks the rate is dropped, with the limit it broke named in the drop reason.
- **REQ-RELAY-6** A session closes when its host's connection closes or the host sends nothing for the heartbeat period (default 15000 ms, checked when the clock ticks). Every joiner is told the session is closed and is dropped, and the ID is then refused as in REQ-RELAY-2. A joiner who leaves or is dropped frees its seats, and the host is told. A joiner is held to the same silence limit as the host — only events a client sends count as activity, so a joiner that only receives frames is as silent as one that sends nothing — and loses its seats when it is silent for the heartbeat period; the session itself still closes only on host silence.
- **REQ-RELAY-7** `src/relay/core.ts` does no I/O and imports nothing from `node:*`, `ws`, `phaser` or the DOM. Every effect (a send, a drop, a close) comes back as plain data, and time and randomness come in as arguments. The suite runs under `npm test`.
- **REQ-RELAY-8** `npm run relay:doc` writes `references/documents/network-messages.md` from the relay's own tables of message types and limits, as `npm run controls:doc` does for the controls. The file is listed in `references/documents/INDEX.md`, and a test fails when the committed file differs from what the generator would write.

### Edge Cases & Constraints
- **A near-miss ID** never reveals that a similar session exists: same reason, same wording as an unknown one.
- **The first of two racing joiners wins.** The relay handles one event at a time, so "first" is the order it was called in.
- **A host that closes while joiners are being refused** still closes the session once and tells each joiner once.
- **Rate window.** A message at exactly the window's edge starts a new window. The tests pin this.
- **Security.** A client must only reach its own session: a test sends the same payload from a joiner of session A, naming a seat and an ID from session B, and checks nothing is delivered to B.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-RELAY-1 | Test: IDs are 6 characters from the alphabet; a random source that repeats forces a retry and still returns a unique ID. |
| REQ-RELAY-2 | Test: join succeeds and the host is told; unknown, closed and near-miss IDs give exactly `No such session`. |
| REQ-RELAY-3 | Test: a fifth seat is refused with `The party is full` and the session is unchanged; the race gives the last seat to the first caller. |
| REQ-RELAY-4 | Test: routing in both directions; no joiner-to-joiner and no cross-session delivery; a host message to an unknown seat is an error to the host only. |
| REQ-RELAY-5 | Test: oversized message, a flood and a bad origin each give the right refusal or drop and reason; an empty origin list refuses all. |
| REQ-RELAY-6 | Test: host close and host silence past the heartbeat close the session and tell every joiner once; a joiner leaving frees its seats. |
| REQ-RELAY-7 | Test: a check reads `src/relay/core.ts` and fails on any forbidden import. |
| REQ-RELAY-8 | Test: the committed reference equals the generator's output; the INDEX line exists. |

### Open Questions
None. Names of the functions and message types are the builder's to choose, and the reference records them.

### Where to start
- `src/state/party.ts` for the style: plain functions, no Phaser, comments citing the PRD and REQ.
- `tests/party.test.ts` for the test style: a `check(name, ok, detail)` helper and one block per requirement. `scripts/run-tests.mjs` runs every `tests/*.test.ts`, so a new file needs no registration.
- `scripts/controls-doc.ts`, `src/config/controls-doc.ts` and `tests/controls.test.ts` for a generated reference and the test that pins it. Add `relay:doc` to `package.json` beside `controls:doc`.
- `docs/prds/network-play.md` and `docs/prds/network-play-01-relay.md` for the wider plan this belongs to. This PRD is the rules-only part of slice 01.
- `references/documents/INDEX.md` for the index line.
