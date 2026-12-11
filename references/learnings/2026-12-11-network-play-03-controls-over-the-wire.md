# Network play 03: Controls over the wire — 2026-12-11
**What was built:** A joiner's seats now play. The host's start keeps the session open into the Academy, and each joiner shows a Playing screen. Every 50 ms a joiner sends one `controls` message with a frame for each of its locked seats that has a device: the stick, the aim stick, the buttons held and the presses since the last send. The host validates every message and reads each seat as the device `remote:<seat>` through `InputActions`, so the whelp moves, aims, attacks and uses SKILL by the same code as a local one.

**Key decisions:**
- **One message per tick, not one per seat.** The relay allows 60 messages a second per connection, so a message holds up to four frames and stays under 1024 bytes. Two seats each sending at 30 Hz would have been dropped.
- **Only `attack` and `skill` cross the wire.** Every menu, confirm, cancel and tab button is dropped by the host, so a joiner can never open a menu, a bed, a chest or the shop. Those are slice 05's.
- **The sender comes from the relay's tag, never a field.** A frame names its seat only by its place among the sender's own seats (`group[index]`), so a joiner can only move its own whelps. `validateControls` rebuilds each frame from known fields, clamps each axis and then the vector to length 1, turns an aim below the dead zone to `null`, refuses non-finite numbers, and reads at most four frames and eight names a list. A frame that is not valid is left out and the rest are still read.
- **Presses are kept until read.** The joiner holds presses between sends (`PressKeeper`) and the host holds them between reads (`RemoteInputs`), so a press shorter than a tick or a frame is read once.
- **A silent seat is neutral, a departed seat has no frame.** After 1000 ms without a message a seat reads as neutral and its held presses are cleared. A seat whose joiner left has no frame, so the Academy stands its whelp as for an unplugged pad, which already existed.
- **The reading is bound once, at the lobby's start, and ends with the session.** The security audit found that rebuilding it in the Academy from the party (which still lists a departed joiner's seat) let a new joiner take the freed seat and drive the old whelp, and that seat events between scenes were lost. `bindHostControls` now runs in the same moment the lobby has read its last event, the lobby leaves its hooks in place, the Academy does nothing, and `setActiveClient` unbinds when the session ends.
- **A remote seat takes the pad defaults for aim.** `aimKind` returns `pad.remote`. It cannot open the menu where those are edited.
- **A keyboard seat auto-aims for now.** The mouse's world point needs the joiner's picture (slice 04). Pad sticks and the touch drag work.

**Patterns introduced:**
- `src/state/netInput.ts`: the frame, `validateControls`, `controlsFrame`, `PressKeeper` and the `RemoteInputs` store with injected time, all pure.
- `src/net/hostControls.ts` and `src/net/remoteInputs.ts`: `attachHostControls` binds a client to a store, and `bindHostControls` and `unbindHostControls` tie it to the active session.
- `CONTROLS_SEND_MS` and `REMOTE_STALE_MS` in `src/config/net.ts`: the two numbers to tune on a real connection.
- `remoteSeatOf` and `isRemoteDevice` in `state/players.ts`, and `CONTROLS_MESSAGE_DOCS` for the generated reference.

**Files changed:** `src/state/netInput.ts`, `src/net/hostControls.ts`, `src/net/remoteInputs.ts`, `src/net/active.ts`, `src/input/InputActions.ts` (a frame for each remote seat), `src/scenes/LobbyScene.ts` (binds the reading and keeps the session), `src/scenes/JoinScene.ts` (the Playing screen and the send), `src/scenes/AcademyScene.ts`, `src/state/aimSettings.ts`, `src/state/players.ts`, `src/relay/relay-doc.ts` and `references/documents/network-messages.md` (Play messages), `tests/net-input.test.ts`.

**Not done, by decision:** a joiner can still join after the game has started and sits with no whelp, a joiner that leaves mid-game stands its whelp with no notice to the host, and the host closing the relay is not reported in game. All of these are slice 06 (leaving and rejoining). A keyboard and mouse seat's manual aim waits for slice 04.

**Links:** [Controls over the wire PRD](../../docs/prds/completed/network-play-03-controls-over-the-wire.md), [Remote seats](2026-12-11-network-play-02b-remote-seats.md), [Snapshots PRD](../../docs/prds/network-play-04-snapshots.md), [Network messages reference](../documents/network-messages.md)
