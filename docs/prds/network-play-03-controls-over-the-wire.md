# PRD: Network play 03: Controls over the wire

Status: draft. 2026-12-11

### Problem
A joiner holds a seat in the host's lobby but can't move: starting the game ends the session, and a joiner's controls never reach the host's game.

### Goal
The session stays open when the host starts the game. A joiner sends its seats' controls as data about 20 times a second. The host validates each message and reads it as the device `remote:<seat>`, so the whelp moves, aims, attacks and uses SKILL as for a local device. The joiner's own screen shows no picture until slice 04.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The third slice of [Network play](network-play.md). It makes remote seats play, and sets the rule the later slices keep: a remote seat is a device like any other. It builds on [Remote seats in the lobby](completed/network-play-02b-remote-seats.md), which put `remote:<seat>` whelps in the party, and on the relay's limits in [Relay sockets](completed/network-play-01b-relay-sockets.md).

### User Journeys Affected
The host's start no longer ends the session, and a joiner gets a "Playing" screen in place of the one that said the game started. No other screen is new. A joiner's whelp walks about in the host's Academy.

### Scope
**In scope**
- The session surviving into the Academy, and a joiner's "Playing" screen.
- A `controls` message from a joiner: sticks, held buttons and fresh presses for each of its seats, one message per tick.
- Pure validation on the host, and a store that reads a remote seat as a device.
- `InputActions` returning a frame for each remote seat, neutral when the seat is silent.
- The message added to the generated reference.

**Out of scope**
- Snapshots and the joiner's picture (slice 04). A keyboard joiner's mouse aim needs the picture, so until then a keyboard seat auto-aims.
- Menus, the pause menu, beds, chests and the shop for remote seats (slice 05). Their buttons are never sent.
- A joiner leaving cleanly mid-game, the host leaving, and rejoining (slice 06).
- Prediction on the joiner.

### Requirements
- **REQ-CTRL-1** Starting the game from a hosted lobby no longer ends the session. The host keeps its connection into the Academy and sends each joiner `started`, and each joiner goes to a "Playing" screen that says its seats are playing on the host's screen and how to leave. The session ends when the host's player reaches the mode screen or leaves the page, and a joiner's "Playing" screen goes back to the mode screen when it does.
- **REQ-CTRL-2** A joiner sends `controls` every 50 ms while it plays: one message holding a frame for each of its seats that has a device. A frame is the seat's stick (`move`), its aim stick (`aim`, or null), the gameplay buttons it holds (`down`) and the ones pressed since the last message (`pressed`). Presses are kept until sent, so a press shorter than a tick is not lost. It sends nothing about the game.
- **REQ-CTRL-3** The host validates every `controls` message before it is used. The sender comes from the relay's tag, and each frame names its seat only by its place among the sender's own seats. Only `attack` and `skill` are known buttons: any other name, including every menu button, is dropped. `move` and `aim` are finite numbers, each axis clamped to -1 to 1 and the vector to a length of 1, and `aim` below the stick dead zone is null. At most four frames, eight names per list and one frame per seat are read. Anything that is not valid is ignored without effect.
- **REQ-CTRL-4** The host reads a remote seat as the device `remote:<seat>` through `InputActions`: `devices()` lists it and `frame()` returns a frame of the same shape as a local one, with no pointer and no clicks. Its fresh presses are held until the frame reads them, once. A seat that has sent nothing for 1000 ms reads as neutral: no movement, no aim, nothing held. A seat whose joiner has left has no frame, so its whelp stands as for an unplugged pad.
- **REQ-CTRL-5** In the host's Academy a remote whelp moves, aims (a stick aim, else the auto-aim), attacks and charges SKILL by the same code as a local one. No remote message can open a menu, a bed, a chest or the shop.
- **REQ-CTRL-6** One joiner's messages stay inside the relay's limits whatever it holds: four seats in one message of at most 1024 bytes, 20 messages a second, and no other traffic but the heartbeat.
- **REQ-CTRL-7** The `controls` message and its fields are added to the generated message reference, and a test fails when it is stale.

### Edge Cases & Constraints
- **A frame for a seat the sender doesn't hold,** or an index past its seats, is ignored.
- **A joiner that goes quiet** is held at neutral after 1000 ms, so its whelp stops and its skill charge ends.
- **Messages arrive late or in a burst.** The host uses the latest frame, and fresh presses from every message since the last read are kept and read once.
- **A seat with no device yet** sends no frame and reads as neutral.
- **A joiner with two seats and two devices** sends one message with two frames.
- **Aim.** A pad stick or the touch drag aims. A keyboard seat has no pointer on the host's world, so it auto-aims until slice 04 shows the world.
- **Same screen is untouched,** and a local device's frame is built as before.
- **Security.** The host trusts a joiner's controls only after validation. A security audit is mandatory for this slice: the sender's identity, the clamps, the whitelist of buttons, and that a flood or a forged frame can't move another seat's whelp or open a menu.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-CTRL-1 | By eye on two browsers: start the game, and the joiner is on the "Playing" screen while the session stays up. Test: the host's start doesn't close the client. |
| REQ-CTRL-2 | Test: a frame built from a device round-trips through JSON, holds only the fields above, keeps presses until a send, and fits in 1024 bytes with four seats. |
| REQ-CTRL-3 | Tests: clamping, a unit-length limit, a dead-zone aim, an unknown or menu button dropped, a wrong index and a forged field ignored, a fifth frame and long lists ignored, and non-numbers and non-objects ignored. |
| REQ-CTRL-4 | Tests: a remote device reads like a local one, presses are read once, a silent seat is neutral after 1000 ms, and a freed seat has no frame at once. |
| REQ-CTRL-5 | By eye: a joiner walks, aims, attacks and uses SKILL on the host's game. A menu button from a joiner does nothing. |
| REQ-CTRL-6 | Test against the real relay: a joiner with two seats sends at 20 a second for several seconds and is not dropped. |
| REQ-CTRL-7 | `tests/relay.test.ts` fails when the committed reference differs from the generator. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- 50 ms (20 a second) is a number to tune on a real connection, along with the 1000 ms before a seat reads as neutral.

### Where to start
Build after [Remote seats in the lobby](completed/network-play-02b-remote-seats.md) has merged.
- **Input:** `src/input/InputActions.ts`: `update()` (line 194) clears and refills `frames`, `devices()` and `frame()` are at lines 184 and 189, and `record()` shows how a `DeviceFrame` is built from a source. Add the remote frames at the end of `update()`, from a store kept outside the scene (the scene is rebuilt per screen). `DeviceFrame` is the type at line 29.
- **Pure rules:** new `src/state/netInput.ts` (the frame type, `validateControls`, the `RemoteInputs` store with injected time) and `tests/net-input.test.ts`. Model the style on `src/state/remoteSeat.ts` and `tests/remote-seat.test.ts`. The stick maths are `stickAimDirection` and `length` in `src/state/stick.ts` and `src/state/movement.ts`, the dead zone is `STICK_DEAD_ZONE` in `src/config/input.ts:159`, and the known buttons are the `ButtonAction` type at line 7.
- **Wiring the host:** `src/scenes/LobbyScene.ts` where the party is built and `started` is sent (the `closeActiveClient()` just after it goes), and `src/scenes/AcademyScene.ts` `init` (line 330) and `create` (line 348), where the client's `onForward` is attached and detached on SHUTDOWN. `RelayClient.state.joiners` gives each joiner's seats, and the first of a group is the relay's tag (`src/net/client.ts`).
- **The joiner:** `src/scenes/JoinScene.ts`: `stepJoined` and the `started` flag read at the top of `update`. Add a playing stage that sends the frames of the claimed devices on a timer and shows its text, with the menu button to leave.
- **Aim kind:** `src/state/aimSettings.ts:22` (`aimKind`) maps a device to a settings kind and has no case for `remote:<seat>`. Give it one, so a remote seat uses defaults.
- **Reference:** `src/relay/relay-doc.ts` renders `network-messages.md`, and `LOBBY_MESSAGE_DOCS` in `src/state/remoteSeat.ts:168` is the table to copy for the new message.
