# PRD: Network play 05c: Fixtures

Status: draft. 2026-12-12

### Problem
A joiner cannot use the Academy's bed, chest or shop, so it cannot rest, store items or buy and sell.

### Goal
A joiner uses a bed, the chest and the shop from its own screen as its own page, with the world running, on the mechanism [05b](network-play-05b-pages.md) built.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The last step of the menus work in [Network play](network-play.md). The bed, chest and shop pages are drawn from a description like the pause menu's, and the use action reaches the host the way the other buttons do.

### User Journeys Affected
The Academy loop for a remote seat: rest, stash, shop, ready up.

### Scope
**In scope**
- A joiner's use action, read on the host for a remote seat as it is for a local one, so standing at a fixture and pressing it opens the page for that seat.
- The bed (rest to full HP), the chest and the shop as the seat's own pages, with the same rules and the group's shared chest and shop stock.
- Two seats at the chest or the shop at once: each action is applied on the host in turn, and each page redraws from the result.

**Out of scope**
- Pages other than these (05b), the Trial flow (05a), a time limit, leaving and rejoining (06).

### Requirements
- **REQ-FIX-1** A remote seat standing at a bed, the chest or the shop and pressing use gets that page, with the same rules as a local seat.
- **REQ-FIX-2** The page is the seat's own, as in 05b: private to it, drawn on its screen, and not freezing the world.
- **REQ-FIX-3** The chest and the shop's stock belong to the group. When two seats act on them, the host applies each press in order and sends each seat the page as it now is. A seat never sees a stale count for longer than one update.
- **REQ-FIX-4** A page closes when its whelp is defeated or moves away from the fixture, as locally.

### Edge Cases & Constraints
- **Two seats buying the last item:** the first press wins, the second sees it gone and nothing is charged.
- **A press for a page that is closed** is ignored.
- **A hostile press** can only ever name a row of a page the seat has open, and the host checks it against the page.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-FIX-1 | By eye: a joiner rests, stashes and buys. Tests for the use action read from a remote device. |
| REQ-FIX-2 | By eye: others keep playing while the page is open. |
| REQ-FIX-3 | A test: two seats buy the last item, the first gets it and the second is not charged. |
| REQ-FIX-4 | By eye: walking away closes it. |
| All | `npm test`, `npm run build` and `npm run relay:build` pass. |

### Open Questions
- Does the chest need a limit of one seat at a time, so a seat does not move an item another seat is looking at?

### Where to start
Build after [Individual pages](network-play-05b-pages.md) has merged.
- `src/scenes/AcademyScene.ts`: `useFixture`, `updateChest`, `openChest`, `updateShop`, `openShop`, and `pageOpen`.
- `src/entities/ChestPage.ts` and `ShopPage.ts` for what they draw, and `src/state/shop*.ts` and `src/state/inventory.ts` for the rules.
- The mechanism and its message are 05b's.
