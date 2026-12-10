# PRD: Network play 01b: Relay sockets

Status: draft. 2026-12-10

### Problem
The relay's rules exist ([Relay core](completed/relay-core.md)) but nothing can connect to them. There is no server, no image and no way for a browser to reach a session.

### Goal
A small WebSocket service that puts the relay core behind sockets: it turns each frame into a core event, runs the effects the core returns, ticks the core's clock, and ships as its own container image. The game does not change and still works with no relay.

### Users & Roles
- The **designer (Steve)**, who runs the relay and later points the game at it.
- **Players**, who never see this slice.

### Product Fit
The socket half of slice 01 of [Network play](network-play.md). It finishes [The relay](network-play-01-relay.md), whose rules-only half is [Relay core](completed/relay-core.md). Slice 02 adds the game's client.

### User Journeys Affected
None. This slice has no screen.

### Scope
**In scope**
- `server/index.ts`: the WebSocket service around `RelayCore`.
- A build step that bundles the service, the core and `ws` into one file.
- `Dockerfile.relay`: its own image, run as a non-root user.
- A socket test suite in `tests/` driven by scripted clients.
- A "Wire format" section in the generated `network-messages.md`.

**Out of scope**
- Any change to the game, the start screen or the lobby (slice 02), and the web image (`Dockerfile.web`, `nginx.web.conf`).
- The game's connect-src CSP and the client in `src/net/` (slice 02).
- Routing a path or hostname to the relay, and the Kubernetes manifests. Those are the arbres repo's, and Steve applies them.
- Game messages. The relay forwards payloads untouched.
- Saving. Sessions live in memory only.
- Any change to `src/relay/core.ts` beyond what a later slice needs.

### Requirements
- **REQ-SOCK-1** The service accepts WebSocket connections on `PORT` (default 8092). Each socket gets a connection ID the server assigns (never read off the wire, at most 128 characters, never reused while the process runs). On open, the service gives the core a `connect` event carrying the request's `Origin` header, or `null` when there is none.
- **REQ-SOCK-2** The wire is JSON text frames, one object each. A client sends only `{"type":"create","seats":n}`, `{"type":"join","id":s,"seats":n}`, `{"type":"message","payload":…,"seat":n}` (`seat` is the host's) and `{"type":"heartbeat"}`, which become the core's `create`, `join`, `message` and `heartbeat` events. Other fields are ignored. `bytes` is the raw frame's size in bytes, measured before parsing, for every frame. A binary frame, a frame that is not a JSON object, or a `type` outside these four is dropped with the reason `bad frame`. The relay sends the core's frames as JSON, unchanged.
- **REQ-SOCK-3** The service runs every effect the core returns, in order. A `send` writes the frame to that connection if its socket is open. A `drop` closes the socket with code 1008 and the reason (cut to 123 bytes), and terminates it if it has not closed after one second.
- **REQ-SOCK-4** A socket that closes or errors gives the core a `close` event once. Nothing from a socket is passed on after its drop, whatever the socket sends.
- **REQ-SOCK-5** The service calls the core's `tick` every 1000 ms (`TICK_MS`, so the tests can shorten it) with the real clock and runs the effects. The random source is built on `crypto.getRandomValues`, never `Math.random`, so session IDs can't be predicted from earlier ones.
- **REQ-SOCK-6** The WebSocket library's `maxPayload` is a hard ceiling of 65536 bytes, so a huge frame is never buffered. The core's size limit (4096) applies to every frame, not only `message`: the socket layer drops a larger one with the core's size reason, because create, join and heartbeat frames carry client-controlled fields too.
- **REQ-SOCK-7** Config comes from the environment and fails closed. `ALLOWED_ORIGINS` is a comma-separated list, empty or unset refuses every origin (the core's rule). `MAX_CONNECTIONS` (default 200) caps open sockets, and an upgrade over it is refused with HTTP 503. A config the core rejects stops the process at start with the field named.
- **REQ-SOCK-8** Plain HTTP `GET /healthz` answers 200 `ok`. Every other plain HTTP request gets 404. The service logs a line per connect, drop and close with the connection ID and the reason, and never a payload, an ID or an origin it was not asked to.
- **REQ-SOCK-9** `npm run relay:build` bundles `server/index.ts`, `src/relay/core.ts` and `ws` with esbuild into `server/.build/relay.mjs`. `Dockerfile.relay` builds in a first stage (`npm ci`, `npm test`, `npm run relay:build`) and a second stage holds only Node and that file, runs as UID 1000, and exposes `PORT`. `src/relay/core.ts` is not edited, so REQ-RELAY-7 and its test still pass.
- **REQ-SOCK-10** The game is untouched: `git diff main --stat` shows nothing under `src/` outside `src/relay/`, and nothing in `Dockerfile.web` or `nginx.web.conf`. `npm run build` and `npm test` pass with no relay running.
- **REQ-SOCK-11** `npm run relay:doc` adds a "Wire format" section to `references/documents/network-messages.md`: the four client frames, the relay's frames, the close codes and reasons, the ceiling and the environment variables. The existing staleness test covers it.

### Edge Cases & Constraints
- **No `Origin` header** is a `null` origin, which the core refuses. A scripted test client sets one.
- **A client that connects and sends nothing** is dropped by the core's idle rule on a tick, as a silent joiner is.
- **A drop is not a close.** The service closes the socket itself, then sees its `close` event and passes it on once. The core ignores a second.
- **An upgrade on any path but `/`** is a 404 (the path is compared as text, never parsed, so a malformed target can't throw), and a reset on a refused upgrade is handled, not fatal. The service also drops a socket whose unsent backlog passes 256 KiB, so a peer that never reads can't make it buffer without limit. An empty `PORT` is a config error, not a random port, and an `ALLOWED_ORIGINS` entry must be `scheme://host[:port]` (`null` and `*` are refused).
- **Closing a socket that is already gone** must not throw. Every send and close is guarded.
- **A frame that arrives after the drop but before the socket closes** is ignored without being parsed.
- **Security.** This is a new network surface. A security audit is mandatory: the Origin check, the size ceiling and the core's limits in front of real frames, the non-root image, that a client can only reach its own session over real sockets, and that no payload is logged.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-SOCK-1, 2 | Socket test: create returns `created`, a join with its ID returns `joined` and the host is told, and a client-supplied `connectionId` field has no effect. A binary frame, bad JSON and an unknown `type` are each dropped with `bad frame`. |
| REQ-SOCK-3, 4 | Socket test: an oversized frame closes the socket with 1008 and the size reason. Closing a joiner's socket gives the host `seatFreed`. A frame sent after a drop reaches nobody. |
| REQ-SOCK-5 | Socket test with a short `TICK_MS` and heartbeat: a silent host closes the session and the joiner gets `sessionClosed`. A check reads `server/index.ts` and fails on `Math.random`. |
| REQ-SOCK-6 | Socket test: a frame over 65536 bytes closes the socket with 1009. A padded heartbeat, create and join over 4096 bytes are each dropped with the size reason. |
| REQ-SOCK-7 | Socket test: a bad and a missing `Origin` are refused with the core's reason, an empty list refuses all, and the 201st socket gets 503. A bad config exits non-zero naming the field. |
| REQ-SOCK-8 | Socket test: `/healthz` is 200, any other path 404, and the captured log has no payload. |
| REQ-SOCK-9 | `npm run relay:build` writes the bundle, and `node server/.build/relay.mjs` starts and answers `/healthz`. Steve builds the image after a confirm. |
| REQ-SOCK-10 | Diff check against `main` and `npm run build` with no relay running. |
| REQ-SOCK-11 | `tests/relay.test.ts` fails when the committed reference differs from the generator's output. |

### Open Questions
- **Decided, not built: no per-address cap.** `MAX_CONNECTIONS` is global, and a non-browser client can send any `Origin`, so one address can fill every slot. The Origin check stops other websites driving a visitor's browser. It is not access control. Per-address limits are the ingress's job in arbres (the service sees only the proxy's address), and slice 02's deployment note should ask for them.
- **Decided, not built: session IDs are about 30 bits.** A failed join is refused, not dropped, so a patient client could guess a live ID. The payload is game state only, and the core is not changed here. A later slice can drop a connection after a few refused joins.
- **Where the relay is reached from** (a path on `clans.arbres.home`, or its own host) is the arbres repo's to settle, and slice 02's CSP `connect-src` follows it. The service doesn't care: it takes any path.

### Where to start
- **Model:** `/home/steve/git/uprite-royale/server/index.js`: the `WebSocketServer` with `maxPayload` and `verifyClient` at lines 48 to 61, and the interval that sweeps silent sockets at lines 355 to 365. Copy the shape, not its Origin or game code: here the core does the Origin check.
- **The core:** `src/relay/core.ts`. `RelayCore` is constructed from a `RelayConfig` at line 215 (`allowedOrigins`, `limits`). `handle(event, nowMs, random)` at line 251 and `tick(nowMs)` at line 332 return `RelayEffect[]`, either `{kind:"send", to, frame}` or `{kind:"drop", connection, reason}`. The event and frame types are at lines 128 to 155.
- **Bundling:** copy the `relay:doc` script in `package.json` (esbuild, `--bundle --platform=node --format=esm`). `ws` is bundled, so it goes in `devDependencies` and the lockfile changes with it. If the bundle warns about `bufferutil` or `utf-8-validate`, mark them `--external`, since they are optional. `esbuild` is only a transitive dependency today, so add it to `devDependencies` explicitly if the build needs it. Add `server/.build/` to `.gitignore` beside `scripts/.build/`.
- **Tests:** `tests/relay.test.ts` for the `check(name, ok, detail)` style. A new `tests/relay-socket.test.ts` is picked up by `scripts/run-tests.mjs` with no registration. `server/index.ts` exports `startRelay({ port, allowedOrigins, limits, tickMs, maxConnections })` returning `{ port, close }`, so the test starts it on port 0, and the entry file reads the environment and calls it.
- **Image:** `/home/steve/git/uprite-royale/Dockerfile.relay` for the shape. Use `node:22.23.5-alpine`, as `Dockerfile.web` does, and `USER 1000:1000`.
- **Reference:** `src/relay/relay-doc.ts` is the renderer for `network-messages.md`. Add the wire section there, run `npm run relay:doc`, and commit the output.
- **Docs to finish with:** `references/documents/stack.md` line 66 (the relay section) and the line in `references/documents/INDEX.md`. Deployment (`jsonnet/applications/clans/` in arbres) is Steve's: report the image name and port, and never apply anything.
