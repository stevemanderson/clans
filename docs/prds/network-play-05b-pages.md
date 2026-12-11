# PRD: Network play 05b: Individual pages

Status: draft. 2026-12-12

### Problem
A joiner cannot open the pause menu, so it cannot spend stat points, change gear, choose a skill or read its stats. On one screen those pages cover everyone's view, so they freeze the world. Over a network each player has its own screen, and that reason is gone.

### Goal
A joiner opens its own pause menu, with its stats, inventory, skills and bestiary, on its own screen. The world keeps running for everyone, and nobody else sees the page.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The sixth step of [Network play](network-play.md), after [the Trial flow](network-play-05a-trial-flow.md). The pause menu is the first of the player's own pages; [05c](network-play-05c-fixtures.md) adds the bed, chest and shop on the same mechanism.

### User Journeys Affected
Managing a character (gear, points, skill) from a joiner, while the group plays on.

### Scope
**In scope**
- A page state per seat, held on the host, that more than one seat can have open at once.
- The host sending each joiner only its own seats' pages, as a description of what to draw, in the snapshot's own message or beside it.
- The joiner drawing a page from that description with one generic renderer, and sending only controls. The host applies each press to the seat's page, using the same page rules as a local seat.
- A mark over the whelp whose player has a page open, drawn on every screen.
- The host's own local seats: with joiners in the session a local page is still modal on the host's screen but freezes nobody. With no joiners it plays as before.
- The Controls tab is left out for a remote seat: a joiner's keys are its own browser's.

**Out of scope**
- The bed, chest and shop (05c), the Trial flow (05a), a time limit, leaving and rejoining (06).
- Making a page smaller for a phone.

### Requirements
- **REQ-PAGE-1** A remote seat opens its pause menu with its menu button, which the host reads as a menu press for that seat only. It closes with menu or cancel, as locally. The controls message gains the menu buttons the page needs (the stick, confirm, cancel, tab left and right), and the host reads them only while that seat's page is open.
- **REQ-PAGE-2** A page's state lives on the host per seat. Opening one does not freeze the world, does not stop other seats' controls and does not open anything on another screen.
- **REQ-PAGE-3** The host describes each open page as plain data: the panel, the tabs and the active one, the rows with their text, colours and a cursor, and a whelp preview as the whelp's look. The joiner draws it. The description is capped (rows, text length, colours) and a joiner's checker refuses what is out of range.
- **REQ-PAGE-4** The descriptions are sent to the seat that owns the page only. Another joiner never receives them.
- **REQ-PAGE-5** A whelp whose player has a page open shows a mark above it on every screen. It can still be hit and defeated, and a defeat closes its page, as it does locally.
- **REQ-PAGE-6** Spending a point, equipping an item and choosing a skill act on the seat's party member and the host's rules, and the page redraws from the result. A joiner cannot send a result, only a press.

### Edge Cases & Constraints
- **A page open when a Trial starts or ends** closes. The Trial flow wins.
- **Two seats of one joiner** each have their own page, drawn one at a time on that browser: the one opened last on top.
- **A description too large for the message** drops rows from the end before it drops the page.
- **A hostile host's description** is drawn only as known row kinds, within caps, as plain text, never as a texture key, a lookup or markup.
- **A joiner's press arriving after its page closed** is ignored.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-PAGE-1 | Tests: the controls message accepts the menu buttons and the host reads them only while a page is open. By eye: a joiner opens and closes its menu. |
| REQ-PAGE-2 | By eye: the host's whelp and the others keep moving while a joiner's page is open. |
| REQ-PAGE-3 | Tests: each page's description builds, stays under the caps and parses back, and a bad one is refused. By eye: the joiner's page reads like the host's. |
| REQ-PAGE-4 | A test: a description for seat A is not in the message to seat B. |
| REQ-PAGE-5 | By eye: the mark shows on all screens, and a defeat closes the page. |
| REQ-PAGE-6 | Tests: a press sequence changes the party member as it does locally. |
| All | `npm test`, `npm run build` and `npm run relay:build` pass. |

### Open Questions
- Should the page close when the whelp is hit, since a player in a page is easy prey?
- Should the description be one new message to a seat rather than part of the snapshot, since it is private and the snapshot is broadcast? Likely yes, and the relay already has per-seat sends.

### Where to start
Build after [the Trial flow](network-play-05a-trial-flow.md) has merged.
- `src/scenes/AcademyScene.ts`: `updateMenu`, `openMenu`, `closeMenu`, `pageOpen` (see `references/documents/academy-scene.md`). One `menuOwner` and one `menu` there become one per seat.
- `src/entities/PauseMenu.ts` and its pages (`InventoryPage.ts`, `StatsPage.ts`, `SkillsPage.ts`, `BestiaryPage.ts`) draw from state; their rules are in `src/state/menu*.ts` and `src/state/inventory.ts`. The description is built from the same state the page reads.
- `src/state/netInput.ts` for the buttons and `src/net/hostControls.ts` for reading them; `src/net/client.ts` `sendToSeat` for the private send.
- The joiner's side is `src/scenes/RemoteScene.ts` and `src/state/drawPlan.ts`.
