# PRD: Network play 02a: Host and join

Status: completed. 2026-12-10
### Problem
The relay is live at `clans.arbres.home/relay`, but the game never talks to it. A player can't start a session, read out its ID or type one in.

### Goal
A new first screen offers Same screen, Host a session and Join a session. Hosting creates a session and shows its ID. Joining takes an ID and a seat count, shows the relay's refusal if there is one, and otherwise waits in the session. Nothing is played over the network yet.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](../network-play.md).

### Product Fit
The first half of slice 02 of [Network play](../network-play.md), split in two on Steve's decision. It uses the relay from [Relay sockets](network-play-01b-relay-sockets.md). [Remote seats](../network-play-02b-remote-seats.md) follows and puts joiners' clan choices in the lobby.

### User Journeys Affected
A new step before the start screen. See the overview's diagram.

### Scope
**In scope**
- A mode screen as the first scene: Same screen, Host a session, Join a session.
- A relay client in `src/net/`: a pure state machine over an injected socket, and a thin browser adapter.
- A host setup step (how many seats are played on this screen), then the lobby in hosting mode showing the session ID.
- A join screen: ID entry (keyboard, paste, and a letter grid for a pad or touch screen), a seat count, the relay's refusals, and a waiting screen once joined.
- The CSP change that lets the page open the socket.

**Out of scope**
- Remote seats picking a clan, the lobby protocol and the four-seat start rule ([02b](../network-play-02b-remote-seats.md)).
- Controls, snapshots, menus and leaving or rejoining mid-game (slices 03 to 06). A joiner who loses the host here just returns to the mode screen with a message.
- Saved characters and saved sessions over the network.
- Reconnecting a dropped socket.

### Requirements
- **REQ-JOIN-1** The first screen offers Same screen, Host a session and Join a session. Same screen goes to today's start screen and lobby unchanged. The game starts and plays with no relay running: the relay is first contacted only when Host or Join is confirmed.
- **REQ-JOIN-2** `src/net/` holds the relay client. Its session state (connecting, hosting, joined, refused, closed) is a pure function of the relay's frames and the user's actions, tested with a fake socket. The browser adapter opens `wss://<page host>/relay` when the page is served over https, and `ws://localhost:8092/` when the page is on localhost. It sends `create` and `join` as the [wire format](../../../references/documents/network-messages.md) says, ignores a frame it does not know, and drops a connection whose frame is not valid JSON.
- **REQ-JOIN-3** The client sends a `heartbeat` every 5000 ms for as long as it is connected, from a timer that a hidden tab does not throttle (a Web Worker timer, with `setInterval` as the fallback), so the relay's 15000 ms limit holds in a background tab.
- **REQ-JOIN-4** Host a session first asks how many seats are played on this screen, 1 to 3, and sends it as the `create` seat count. The lobby then offers exactly that many local seats. A failed create shows the relay's reason and stays on the host screen.
- **REQ-JOIN-5** The hosting lobby shows the session ID in large type and a way to copy it to the clipboard (and says so when the copy fails). It shows how many remote seats have joined, from the relay's `joined` and `seatFreed` frames. Starting the game closes the session: nothing is played over the network in this slice.
- **REQ-JOIN-6** The join screen takes a 6-character ID and a seat count, 1 to 4. The ID entry accepts only the relay's alphabet (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`), upper-cases what is typed, ignores anything else, and holds at most 6 characters. Join is offered only with a full ID.
- **REQ-JOIN-7** The ID can be entered three ways: typed on a keyboard, pasted with Ctrl+V, or chosen on an on-screen grid of the 31 characters driven by the menu actions (up, down, left, right, confirm, cancel), so a pad and the touch overlay work as in any menu.
- **REQ-JOIN-8** A refusal (`No such session`, `The party is full`, `Seats must be 1 to 4`) shows the relay's own words on the join screen and keeps the ID typed. A connection that cannot open, or is dropped (for example `origin not allowed`), shows "Can't reach the relay" with the reason and a way back. Neither leaves the player on a blank screen.
- **REQ-JOIN-9** A joined player sees a waiting screen: the session ID, the seats it holds, and Leave. Leaving closes the socket and returns to the mode screen. When the host closes the session (`sessionClosed`) or the socket closes, the player returns to the mode screen with the reason shown.
- **REQ-JOIN-10** `nginx.web.conf`'s `Content-Security-Policy` allows `connect-src` to `wss://clans.arbres.home` as well as `'self'`, and nothing else changes in the policy.

### Edge Cases & Constraints
- **Same screen is untouched.** One extra confirm on the mode screen is the only change to it, and its lobby and tests pass as they are.
- **The host's tab goes to the background.** The heartbeat comes from a worker timer, so it keeps going. The Phaser loop does not matter in this slice.
- **Two players race for the last seat.** The relay decides, and the loser sees `The party is full`.
- **A wrong ID is typed.** The refusal says `No such session` and never whether a near match exists, because the relay says so.
- **Pasting.** A pasted string is cleaned the same way as typing: anything outside the alphabet is dropped and the rest is cut to 6.
- **A `join` while a `join` is in flight** is ignored: one request at a time.
- **Security.** The page treats every relay frame as untrusted: a field of the wrong type is ignored, and nothing from a frame reaches the DOM as HTML. The ID the host shows is the one the relay returned, checked against the alphabet and length before it is drawn.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-JOIN-1 | By eye: three choices, Same screen as before, and the game loads and plays with the relay stopped. A test fails if a scene other than the mode screen opens a socket at start. |
| REQ-JOIN-2, 3 | Test: the client against the real relay (`startRelay` on port 0 from `server/index.ts`, a socket factory that sets the `Origin`): create returns the ID, a join is joined, a refusal is a refusal, a malformed frame is ignored, and a heartbeat goes out on the timer. |
| REQ-JOIN-4, 5 | By eye: host with 2 local seats, read and copy the ID, and a second browser's join changes the remote count. A test pins the seat count sent in `create`. |
| REQ-JOIN-6, 7 | Test: the ID-entry state machine takes typing, paste and grid moves, and rejects other characters. By eye: a pad and a touch screen can enter an ID. |
| REQ-JOIN-8, 9 | By eye on two browsers: a wrong ID, a full session, a stopped relay and a host that quits each show their words and a way back. |
| REQ-JOIN-10 | The built `nginx.web.conf` carries the policy. By eye in the browser: the socket opens on `clans.arbres.home` with no CSP error in the console. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- Where the grid sits on a small touch screen and whether Ctrl+V works on a phone are design details to settle at build time. The grid is the fallback.

### Where to start
- **Scenes:** `src/main.ts:39` lists the scenes (`[StartScene, LobbyScene, AcademyScene]`). Add `ModeScene` first, then `HostScene`, `JoinScene` and `WaitingScene`. Copy `src/scenes/StartScene.ts`: `create` (line 31), the `MenuScreen` rows through `show(head, rows, foot, cursor)` at line 173, and the `InputActions` frame loop at line 83. `StartScene` stays as the Same screen path, and `scene.start("StartScene")` replaces nothing in it.
- **Pure state:** `src/state/session.ts:78` (`StartState`, `stepStart`) is the model for a cursor-and-actions state machine with no Phaser import. Put the mode, host-setup and ID-entry states in `src/state/` the same way, and test them like `tests/party.test.ts` (the `check(name, ok, detail)` helper).
- **Lobby in hosting mode:** `src/scenes/LobbyScene.ts`: `init` (line 66) takes the data passed to the scene, so `{ host: { id, localSeats } }` goes there. `canJoin` and `MAX_WHELPS` (`src/config/players.ts`, `src/state/players.ts:20`) are where the local cap becomes `localSeats`. The start is the `AcademyScene` start at line 168. Leave Same screen's cap at `MAX_WHELPS`.
- **Relay client:** new `src/net/`: `client.ts` (the pure state machine over `{ send, close }`), `browser.ts` (the adapter: `WebSocket`, the URL rule, the worker heartbeat) and `idEntry.ts`. The frames and limits are in `references/documents/network-messages.md`, and the types in `src/relay/core.ts` (`RelayFrame` at line 145). Don't import `server/` into `src/`.
- **Test against the real relay:** `tests/relay-socket.test.ts` shows how to start it (`startRelay({ port: 0, allowedOrigins: [ORIGIN], limits: { heartbeatMs: 400 }, tickMs: 50 })`) and `open()` for a `ws` client that sets `Origin`. The new client takes a socket factory, so the test passes one built on `ws`.
- **CSP:** `nginx.web.conf:20`, the `connect-src` directive.
- **Docs to finish with:** the generated reference gains nothing here, but add a line to `references/documents/stack.md` for `src/net/`.
