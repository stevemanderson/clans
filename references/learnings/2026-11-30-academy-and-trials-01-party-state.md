# Academy and Trials 01: party outlives the scene — 2026-11-30

**What was built:** A party record (`src/state/party.ts`) holds one `PartyMember` per joined device — its colour, whelp stats and inventory — outside `AcademyScene`. The lobby builds the party and passes it to the Academy scene; `Whelp` now shows and moves a member's stats and inventory instead of creating its own.

**Key decisions:**
- The party holds exactly the progress that must survive a map change: stats (including HP) and inventory. Position, aim, attack cooldown, respawn timer, sprite and HUD strip stay in the scene, since they are reset by a fresh map.
- `Whelp`'s constructor takes `stats` and `inventory` as references from its party member rather than creating them, so the scene (not the entity) owns their lifetime. A scene given the same `Party` array reuses the same member objects, so restarting the scene with it keeps every whelp's progress untouched.
- A mid-game join (`joinNewWhelp`) appends to the party with `joinParty`, so it stays in sync with `this.whelps` until same-screen-multiplayer's mid-game join is removed in slice 03.
- `AcademyScene` started with no lobby data still works: `init()` falls back to a one-member party for `KEYBOARD_DEVICE`, built the same way (`createParty`), so there is one path for "fresh party" rather than a scene-only special case.

**Patterns introduced:**
- `src/state/party.ts`: `Party` (an ordered `PartyMember[]`), `createParty(devices)`, `createPartyMember(device, joinIndex)`, `findMember(party, device)`, `joinParty(party, device)`. Modelled on `src/state/players.ts`; no Phaser import, so it is covered directly by `tests/party.test.ts`.
- Entities that used to own their own state now take it in from a longer-lived record and only show/move it — the same shape later slices (maps as data, the Academy hub) will reuse for anything that must outlive a scene restart.

**Files changed:**
- `src/state/party.ts` (new), `tests/party.test.ts` (new), `package.json` (test script)
- `src/entities/Whelp.ts` — constructor takes `stats` and `inventory` instead of creating them
- `src/scenes/AcademyScene.ts` — `init()` takes `{ party }`; `addWhelp`, `joinNewWhelp` and `newPlayer` thread a `PartyMember` through
- `src/scenes/LobbyScene.ts` — builds the party with `createParty` and passes it to `AcademyScene`

**Links:** [PRD: Academy and Trials 01](../../docs/prds/completed/academy-and-trials-01-party-state.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
