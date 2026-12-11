# PRD: Network play 05: Menus and Trials

Status: draft. 2026-12-02

### Problem
A joiner can play but cannot open the pause menu, use a bed, a chest or the shop, or take part in the Trial flow.

### Goal
A remote seat does everything a local seat can in the Academy: the pause menu, a bed, a chest, the shop, the ready check, the Trial select and the results. A page is drawn on that joiner's screen, driven by its controls.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The fifth slice of [Network play](network-play.md). It completes play over the network, using the controls and the snapshot from the slices before it.

### User Journeys Affected
A joiner's seat follows the same journey as a local one through the Academy and a Trial.

### Scope
**In scope**
- A remote seat opening each page, with the same rules as a local seat.
- A page drawn on the joiner's own screen from the host's page state.
- Play frozen for the group while any seat has a page open, with the other seats shown who has it.
- The ready check, Trial select, countdown and results for remote seats.

**Out of scope**
- A time limit on a page held open, left for now.
- Leaving and rejoining (slice 06).

### Requirements
Copied from the [overview](network-play.md), where the IDs are provisional until built.

- **REQ-NET-18** A remote seat can open the pause menu, use a bed, a chest and the shop, take part in the ready check, and confirm the Trial select and results, with the same rules as a local seat. The page is drawn on that joiner's screen, driven by its controls.
- **REQ-NET-19** While any seat has a page open, play is frozen for everyone, as it is on one screen, and the other seats are shown who has it open.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **One page at a time.** Only one of the pause menu, chest or shop is open, for the whole group, as on one screen.
- **A joiner who holds a page open** holds the group. The same as a local player, and an open question for later.
- **A page's state lives on the host.** The joiner draws it from the snapshot and sends controls only.
- **A joiner that drops with a page open** closes it for the group.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-NET-18 | By eye on two browsers: a joiner uses a bed, a chest and the shop, readies up, picks a Trial and confirms the results. |
| REQ-NET-19 | By eye: while a joiner has a page open, play is frozen for everyone and the others see who has it. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- Should a page time out or ask first, when it holds the group over a network?

### Where to start
Build after [Snapshots drawn](completed/network-play-04b-snapshots-drawn.md) has merged.
- `src/scenes/AcademyScene.ts`: `updateMenu`, `openMenu` (line 544), `closeMenu` (line 557), `updateChest`, `updateShop`, `updateTrialSelect`, `updateResults` (see `references/documents/academy-scene.md`, *Pause menu, chest, shop* and *Trial flow*). Each reads a device's frame, so a remote device already drives them once slice 03 is in.
- `src/entities/PauseMenu.ts`, `ChestPage.ts`, `ShopPage.ts` and `TrialSelect.ts`: pages that draw from state. The snapshot carries the open page's state, and the joiner's scene draws it.
- `src/state/ready.ts` for the ready check, `src/state/phase.ts` for the phases.
