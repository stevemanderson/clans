# Network play 02a: Host and join — 2026-12-11
**What was built:** A mode screen (Same screen, Host a session, Join a session) is now the first scene. Host asks how many seats are played on this screen (1 to 3), creates a session on the relay and goes to the lobby, which shows the session ID with a COPY ID button and the C key. Join takes a 6-character ID by keyboard, paste or an on-screen grid, plus a seat count (1 to 4), shows the relay's refusals in its own words and waits for the host. Nothing is played over the network yet, and a hosted game that starts ends the session. Same screen is unchanged apart from the one extra confirm.

**Key decisions:**
- **The relay client is a pure state machine.** `src/net/client.ts` takes an injected socket factory and timers, so `tests/net-client.test.ts` drives it against the real relay (`startRelay` on port 0, a `ws` socket that sets `Origin`) and against a scripted socket for frames a relay should never send. `browser.ts` (the WebSocket adapter and worker timers) is kept apart from `browser-url.ts` so a test can import the URL rule without the bundler-only worker URL.
- **The host chooses its local seat count first.** The relay claims the host's seats when it creates the session, but the lobby adds devices one at a time. The setup asks for 1 to 3 seats, so at least one is left for a joiner, and the lobby caps local devices at that number.
- **The heartbeat runs in a Web Worker.** A hidden tab's timers are throttled, and the relay drops a client silent for 15 s. The worker file (`heartbeat.worker.ts`) is served from `'self'`, so the CSP needs no `worker-src` change. If it fails to start or later errors, the timers fall back to the page's own, and `dispose` ends the worker when the client finishes, including a client whose socket never opened.
- **The relay's frames are untrusted.** A field of the wrong type, an ID outside the alphabet and a seat list longer than four are ignored, text is cut to printable characters, and a frame that is not JSON closes the client. A host-side frame before `created` changes nothing, and a join answer counts only while a join is in flight.
- **A request that is not answered ends.** A create or join gets 10 s, then closes with "Can't reach the relay" (never opened) or "The relay did not answer". Cancel works while connecting. The first version had neither, and the player was stuck on "Creating the session..." until the browser's own timeout.
- **Typing and the menu share the keyboard.** A typed letter such as S or E is also a menu action, so on a frame in which a character was added to the ID the keyboard's own presses are skipped (`pressedOnAnyDevice(actions, skipKeyboard)`). A letter that adds nothing (the ID is full) still moves the cursor.
- **The ID is one clean path.** Typing, paste and the grid all go through `cleanId`: upper-cased, anything outside the relay's 31-character alphabet dropped, cut to 6.
- **The origin is the page's.** The browser connects to `wss://<page host>/relay` on https and `ws://localhost:8092/` on localhost, and the relay's `ALLOWED_ORIGINS` is the page's origin. `npm run relay:dev` builds and runs the relay for the dev server's two localhost origins.
- **Lobby fixes from review:** the copy button and its C-key listener are reset on entry and on shutdown, since a destroyed Text from an earlier hosted lobby crashed the next lobby's layout.

**Patterns introduced:**
- `src/net/`: a client with no I/O of its own, and `active.ts` as the one place a scene hands the client on, so a scene's data never carries a socket.
- `pressedOnAnyDevice` for a menu any device may drive, with an optional skip of the keyboard.
- The scenes `ModeScene`, `HostScene` and `JoinScene`, each a `MenuScreen` driven by a pure step in `src/state/` (`netMenus.ts`, `idEntry.ts`).
- A test that only `HostScene` and `JoinScene` can open a socket.

**Files changed:** `src/net/` (`client.ts`, `browser.ts`, `browser-url.ts`, `heartbeat.worker.ts`, `active.ts`), `src/config/net.ts`, `src/state/idEntry.ts`, `src/state/netMenus.ts`, `src/input/pressedUnion.ts`, `src/scenes/ModeScene.ts`, `HostScene.ts`, `JoinScene.ts`, `LobbyScene.ts` (hosting mode), `src/main.ts`, `nginx.web.conf` (`connect-src wss://clans.arbres.home`), `package.json` (`relay:dev`), `tests/id-entry.test.ts`, `tests/net-client.test.ts`, `references/documents/stack.md`.

**Not done, by decision:** remote seats in the lobby are slice 02b. A joiner holds seats it cannot use until then, and a host with joiners that starts the game ends the session. Reconnecting and a joiner told the host left are slice 06. The by-eye run on two browsers was Steve's.

**Links:** [Host and join PRD](../../docs/prds/completed/network-play-02a-host-and-join.md), [Remote seats](../../docs/prds/completed/network-play-02b-remote-seats.md), [Network messages reference](../documents/network-messages.md), [Relay sockets](2026-12-10-relay-sockets.md)
