# Relay core — 2026-12-10
**What was built:** The Network play relay's rules with no sockets. `RelayCore` (`src/relay/core.ts`) takes connection events — connect, create, join, message, heartbeat, close — plus a clock time and a random source, and returns plain effects: frames to send to a connection, and connections to drop with a reason. A later slice puts WebSockets in front of it.

**Key decisions:**
- The rules are pure and event-driven: no I/O, no Phaser, no `node:` imports — a test reads the source and fails on any forbidden import or global (`Date.now`, `Math.random`, `WebSocket`, …). Time arrives as a `nowMs` argument and randomness as an injected source, so no test is timing-dependent.
- A session ID is drawn from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` through the injected source only; a collision retries up to 100 draws, a draw that is not a finite number fails its attempt, and a source that still cannot draw a unique ID answers the host with an error frame (`Could not create a session, try again`) instead of throwing, so a broken random source fails loudly instead of hanging or escaping as an exception.
- The seat check happens before anything is claimed, so a join over the four-seat cap (`The party is full`) changes nothing and the first of two racing joiners takes the last seat.
- A joiner's message goes only to the host, tagged with the joiner's first seat; any seat or session id inside the payload is data, never a routing instruction, so a joiner cannot reach another joiner or another session. Unknown, closed and near-miss IDs all refuse with exactly `No such session`, so a near miss reveals nothing.
- Limits drop the connection with the broken limit named in the drop reason. The rate window holds `[start, start + window)`, so a message at exactly the edge starts a new window (the tests pin this), and the heartbeat close is checked in `tick(nowMs)` once `now - lastHostActivity >= heartbeatMs`.
- A session closes exactly once: its map entry goes before any joiner is told, so a duplicate close is a no-op and the ID is then refused as an unknown one.
- The generated reference (`references/documents/network-messages.md`, written by `npm run relay:doc`) must be byte-identical to the renderer's output; the renderer in `src/relay/relay-doc.ts` is the source of truth and `tests/relay.test.ts` fails on drift, as for the controls and saved-data docs.

**Patterns introduced:**
- `src/relay/`: rules with no I/O. `handle(event, nowMs, random)` returns `RelayEffect[]`, `tick(nowMs)` closes silent sessions and `seatsOf(id)` reports occupancy; the transport executes the effects and owns the sockets.
- Effects as data — `{kind: "send", to, frame}` and `{kind: "drop", connection, reason}` — the same shape the lobby's seat state machine returns (Persistence 03).
- A third generated reference: a pure `render*Doc()` in `src/`, a `node:fs` writer in `scripts/`, one npm script, and a staleness test.

**Files changed:** `src/relay/core.ts` (the rules and the message tables), `src/relay/relay-doc.ts` and `scripts/relay-doc.ts` (the generator), `tests/relay.test.ts` (all eight REQs, fake clock and random), `package.json` (`relay:doc`), `references/documents/network-messages.md` and its INDEX line, `docs/prds/relay-core.md` moved to completed.

**Links:** [Relay core PRD](../../docs/prds/completed/relay-core.md), [Network play 01](../../docs/prds/network-play-01-relay.md), [Network messages reference](../documents/network-messages.md)