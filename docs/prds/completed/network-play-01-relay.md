# PRD: Network play 01: The relay

Status: completed. 2026-12-02
### Problem
The game is static files, so two browsers have no way to find each other.

### Goal
A small relay service that creates a session with a short ID, lets others join it by that ID up to four seats, and forwards messages between the host and its joiners, with limits that protect it.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](../network-play.md).

### Product Fit
The first slice of [Network play](../network-play.md). It is a separate service and changes nothing in the game.

### User Journeys Affected
None yet. This slice has no screen. A scripted test client stands in for the browsers.

### Scope
**In scope**
- A relay service in this repo, with its own image and run script.
- Create, join, refuse, forward and close, with the four-seat cap.
- Limits: message size, rate per connection, an Origin check, and a heartbeat.
- A scripted test client.

**Out of scope**
- The start screen, the lobby and anything in the game (slice 02).
- Game messages. The relay forwards bytes by seat and knows no game rules.
- Saving anything. The relay holds sessions in memory only.

### Requirements
Copied from the [overview](../network-play.md), where the IDs are provisional until built.

- **REQ-NET-1** A relay service creates a session on a host's request and returns an ID. The ID is short, unique among live sessions, and not guessable from the previous one.
- **REQ-NET-2** A join with a valid ID adds the joiner to that session and tells the host. An unknown or closed ID is refused with a reason.
- **REQ-NET-3** A session has at most four seats, counted across every browser in it. A join over the cap is refused with the same wording as the local one.
- **REQ-NET-4** The relay forwards a message only within its own session, and only host-to-joiner or joiner-to-host. A joiner never sees another joiner's controls.
- **REQ-NET-5** The relay limits what it accepts: a maximum message size, a rate per connection, and an Origin check. A connection that breaks a limit is dropped.
- **REQ-NET-6** A session closes when its host's connection closes or stops sending a heartbeat, and every joiner is told.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **Two joiners race for the last seat.** The relay decides and refuses the second.
- **A wrong ID** says no such session, and never whether a near match exists.
- **A joiner can't reach another joiner,** only the host.
- **A host that stops sending a heartbeat** closes the session.
- **Security.** This is a new network surface. A security audit is mandatory for this slice: the Origin check, the size and rate limits, and that a client can only reach its own session.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-NET-1, 2 | Relay test: create returns an ID, a join with it succeeds, an unknown or closed ID is refused with a reason. |
| REQ-NET-3 | Relay test: a fifth seat is refused with the same wording as the local one. |
| REQ-NET-4 | Relay test: a message never crosses sessions, and a joiner never sees another joiner's. |
| REQ-NET-5 | Relay test: an oversized message and a flood drop the connection, and a bad Origin is refused. |
| REQ-NET-6 | Relay test: the host closing, or going silent, closes the session and tells every joiner. |
| REQ-NET-23, 24 | The message reference lists every type and limit, and a test fails when it is stale. |

### Open Questions
- The session ID's length and alphabet are to settle at build time.

### Where to start
- The model is `/home/steve/git/uprite-royale/server/index.js`: the `ws` `WebSocketServer` (line 4 and 48), the Origin check (line 52), the per-connection `players` map with message counters (line 68) and the `send` helper (line 89). Copy those patterns, not its game code.
- `/home/steve/git/uprite-royale/Dockerfile.relay` and its `server/test-limits.mjs` for the image and the limits test.
- New in this repo: `server/index.js` (the relay), `server/package.json`, `server/test-relay.mjs` (the scripted client), `Dockerfile.relay`. The game's own `package.json`, `Dockerfile.web` and `nginx.web.conf` stay as they are, apart from the proxy rule for the relay's path.
- `references/documents/network-messages.md` and its index line, and a test in `tests/` that reads it, as `tests/controls.test.ts` does for the controls reference.
- Deployment is the arbres repo's (`jsonnet/applications/clans/`). Hand Steve the commands, and never apply them.
