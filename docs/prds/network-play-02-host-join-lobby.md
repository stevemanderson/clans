# PRD: Network play 02: Host, join and the lobby

Status: draft. 2026-12-02

### Problem
Even with a relay, a player has no way to start a session, type an ID or take a seat.

### Goal
The start screen offers Same screen, Host a session and Join a session. Hosting shows the session ID. Joining asks for an ID. Remote seats appear in the lobby and pick a clan like local ones.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The second slice of [Network play](network-play.md). It uses the relay from [The relay](completed/network-play-01-relay.md) and the lobby that exists.

### User Journeys Affected
A new step before the lobby, and remote seats in it. See the overview's diagram.

### Scope
**In scope**
- The start screen choices, the ID shown when hosting, and the ID entry when joining with its refusals.
- A client for the relay in the game (`src/net/`).
- Remote seats as `remote:<seat>` devices in the lobby, each picking and locking a clan.
- The four-seat cap counted across local and remote seats.

**Out of scope**
- Playing: controls and snapshots (slices 03 and 04).
- Menus for remote seats.
- Saving a session.

### Requirements
Copied from the [overview](network-play.md), where the IDs are provisional until built.

- **REQ-NET-7** The start screen offers Same screen, Host a session and Join a session. Same screen is today's lobby and does not change.
- **REQ-NET-8** Hosting shows the session ID on the lobby, where a player can read it out and copy it.
- **REQ-NET-9** Joining asks for an ID. A refusal shows its reason and keeps the player on the join screen.
- **REQ-NET-10** A joined browser takes one or more seats, as `remote:<seat>` devices. Each picks and locks a clan on its own, exactly as a local seat does, and the host's lobby shows every seat.
- **REQ-NET-11** The four-whelp cap counts local and remote seats together, and the game starts only when every seat has locked a clan.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **Same screen is untouched.** The couch lobby and its tests keep passing, and the game works with no relay at all.
- **A browser may hold several seats,** so two local and two remote make a full game.
- **A wrong or full session** shows its reason and keeps the player on the join screen.
- **Typing the ID** works on a keyboard, a pad and a touch screen.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-NET-7, 8 | By eye: the start screen offers the three choices, and hosting shows an ID that can be read out and copied. |
| REQ-NET-9 | By eye: a wrong ID and a full session each show their reason on the join screen. |
| REQ-NET-10, 11 | By eye on two browsers: host, join with the ID, pick a clan on each, and see every seat in the host's lobby. The cap counts local and remote seats together, and the game starts only when every seat is locked. |
| All | `npm test` and `npm run build` pass, and same-screen play is unchanged. |

### Open Questions
- How to type an ID on a pad is a design detail to settle at build time.

### Where to start
Build after [The relay](completed/network-play-01-relay.md) has merged.
- `src/scenes/LobbyScene.ts`: `create` (line 36), the device slots stepped by `stepClanChoice` (lines 73 and 77), and the start at line 98. The start screen is a new scene registered in `src/main.ts` (line 21).
- `src/config/players.ts` (`MAX_WHELPS`, `KEYBOARD_DEVICE`) and `src/state/players.ts` (`DeviceId`, `padDevice`, line 9 and 13): add a `remote:<seat>` device in the same shape.
- `src/state/clans.ts`: `stepClanChoice` and `clanChoiceText` are pure, so a remote seat reuses them unchanged.
- New: `src/net/` for the relay client and its message types, which the relay's reference document lists.
