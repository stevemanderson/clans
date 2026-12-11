# PRD: Network play 03: Controls over the wire

Status: draft. 2026-12-02

### Problem
A joiner holds a seat but cannot move. Its controls never reach the host's game.

### Goal
A joiner sends its seat's controls as data. The host validates each message and reads it as the device `remote:<seat>`, so the whelp moves, aims, attacks and uses SKILL as for a local device.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The third slice of [Network play](network-play.md). It makes remote seats play, and sets the rule the later slices keep: a remote seat is a device like any other.

### User Journeys Affected
No new screen. A joiner's whelp walks about in the host's Academy. The joiner's own screen still shows nothing until slice 04.

### Scope
**In scope**
- A control frame message: sticks, held buttons and fresh presses.
- Pure validation on the host: known controls only, clamped sticks, the sender's own seat.
- `InputActions` reading a remote seat as a device, and a seat that stops sending held at neutral.
- The host's own seats going through the same route.

**Out of scope**
- Snapshots and the joiner's picture (slice 04).
- Menus and pages for remote seats (slice 05).
- Prediction on the joiner.

### Requirements
Copied from the [overview](network-play.md), where the IDs are provisional until built.

- **REQ-NET-12** A joiner sends a seat's controls as data: stick values, which buttons are held, and the fresh presses. It sends nothing about the game.
- **REQ-NET-13** The host validates every controls message: known controls only, stick values clamped to the unit range, and the sender's own seat. Anything else is ignored.
- **REQ-NET-14** The host reads a remote seat's controls as the device `remote:<seat>` through `InputActions`, so the whelp's movement, aim, attack and SKILL behave as for a local device. A seat that stops sending is held at neutral.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **A message for another seat** is ignored.
- **Out-of-range sticks** are clamped, and an unknown control is dropped.
- **A joiner that goes quiet** is held at neutral, so its whelp stops.
- **Messages arrive late or in a burst.** The host uses the latest frame, and fresh presses are kept until read.
- **Security.** The host trusts a joiner's controls only after validation. A security audit is mandatory for this slice.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-NET-12 | Tests: a control frame round-trips through JSON and holds nothing about the game. |
| REQ-NET-13 | Tests: clamping, an unknown control dropped, a wrong seat ignored. |
| REQ-NET-14 | Tests: a remote device frame reads like a local one; a silent seat is neutral. By eye on two browsers: a joiner walks, aims, attacks and uses SKILL on the host's game. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- The rate controls are sent at is a number to tune on a real connection.

### Where to start
Build after [Remote seats in the lobby](completed/network-play-02b-remote-seats.md) has merged.
- `src/input/InputActions.ts` (275 lines): reads every device and returns a frame per device, with fresh presses. Add a remote source that fills a device's frame from the latest validated message.
- `src/state/stick.ts` for the stick maths, and `src/config/input.ts` for the control table the validation checks against.
- `src/state/players.ts`: the `remote:<seat>` device from slice 02.
- A pure `src/state/netInput.ts` for the validation and the frame type, with `tests/net-input.test.ts`. The relay's reference document gains the message.
