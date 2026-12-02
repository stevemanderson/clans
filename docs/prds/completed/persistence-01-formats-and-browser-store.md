# PRD: Persistence 01: Formats and a browser store

Status: completed. 2026-12-02
### Problem
Nothing the group or a whelp holds can be written down. Before anything can be saved there has to be a format that is checked, versioned and safe to load.

### Goal
Plain, versioned records for a session and a character, a validator that refuses anything wrong with a reason, an upgrader for older versions, and a store in the browser that saves and loads them.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](persistence.md).

### Product Fit
The first slice of [Persistence](persistence.md). Nothing in play changes yet. Every later slice saves and loads through what is built here.

### User Journeys Affected
None yet. This slice has no screen. The next one adds the start screen's list.

### Scope
**In scope**
- The session and character record types, their version and their limits, as config.
- A pure validator over the game's own tables, and a pure upgrader.
- A store interface and a browser store (IndexedDB, local storage if blocked).
- A reference document of the saved fields, and a test that fails when it is stale.

**Out of scope**
- Saving at any point in play (slice 02).
- Screens of any kind.
- Network or relay storage, which is a later PRD.

### Requirements
Copied from the [overview](persistence.md), where the IDs are provisional until built.

- **REQ-PER-1** A session record holds an id, a name, the time saved, a format version and a difficulty, plus the group's shared state: the completed Trials, the bestiary seen set, the shop, and one entry per seat with its clan, its join colour index and either a character id or a guest's member.
- **REQ-PER-2** A character record holds an id, a name, a format version, and a whelp's own state: clan, skill, stats, inventory, chest and gold.
- **REQ-PER-3** Loading checks every field against the game's own tables. An unknown clan, item, skill, Trial or type, a number out of range, a name that is too long, or an unknown version is refused with a reason that names the field, and nothing is loaded.
- **REQ-PER-4** A record with an older version is upgraded step by step to the current one before it is checked. A newer version than the game knows is refused.
- **REQ-PER-5** A store has load, save, list and remove. The browser store keeps records in IndexedDB, or local storage if it is blocked, and a blocked or full store gives a message and never stops the game.

The across-the-series requirements in the overview (REQ-PER-19, REQ-PER-20) apply to this slice too.

### Edge Cases & Constraints
- **A record is untrusted data.** A person can edit what is in their browser, so every field is checked and nothing is half-loaded.
- **A blocked or full store** gives a message and never stops the game.
- **A game update that removes an item or Trial** is handled by the upgrader, which maps it to a replacement or removes it.
- **Names** are limited in length and are plain text only.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-PER-1, 2 | Tests: a good session and a good character are accepted and survive a round trip through JSON. |
| REQ-PER-3 | Tests: one wrong field at a time (unknown clan, item, skill, Trial or type, a number out of range, a long name, an unknown version), each refused naming the field, with nothing loaded. |
| REQ-PER-4 | Tests: an older version is upgraded to the current one, and a newer version is refused. |
| REQ-PER-5 | Tests with an injected store: load, save, list and remove, and a store that throws leaves the game running. |
| REQ-PER-19, 20 | `npm test` covers the pure rules, and the reference test fails when the document is stale. |
| All | `npm run build` passes. |

### Open Questions
- Numbers (how many characters, name length) are to settle at build time.
- Is an export to a file worth adding here, since storage can be cleared? Left out for now.

### Where to start
- `src/state/party.ts`: `PartyMember` (line 13) and `createPartyMember` (line 38) are what a character and a session's seat are made of.
- `src/state/flag.ts`: the injected-store pattern (`FlagStore`, `loadFlag`, `saveFlag`) to copy so the store runs under the Node tests without a browser.
- `src/scenes/AcademyScene.ts`: `init` (line 302) lists what a session holds beyond the party: `completed`, `seen`, `shop`.
- Validate against the tables with `findClan` (`src/state/clans.ts:110`), the item and weapon tables, `src/state/trials.ts`, `src/state/shop.ts` and the enemy types.
- New files: `src/state/save.ts` and `src/config/save.ts`, and the browser store as `src/storage/browserStore.ts`. `references/documents/saved-data.md` and its index line. `tests/save.test.ts` is found by the glob runner with nothing to register.
- The controls reference test (`tests/controls.test.ts`) is the pattern for a document checked against code.
