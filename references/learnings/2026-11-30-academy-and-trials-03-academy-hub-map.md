# Academy and Trials 03: Academy hub map — 2026-11-30

**What was built:** After the lobby, every joined whelp now appears in its own dorm room in a new, safe Academy map (`src/config/academy.ts`, `ACADEMY` in `src/config/maps.ts`), not the training ground. The Academy has four dorm rooms (owned by join order), a front door opening that does nothing yet, and a temporary door; the training ground gets a matching temporary exit. Standing the whole joined group on either one restarts `AcademyScene` on the other map, carrying the same party (so XP, levels and bags survive the trip). The mid-game join (confirm in the Academy) is removed: only the lobby joins devices.

**Key decisions:**
- `MapDef` grew three optional fields used only by maps with rooms or doors: `dorms` (owner, floor tiles, spawn tile), `frontDoor` (marked wall opening), and `doorTiles` (the door/exit zone). A map without them (the training ground, for `dorms`/`frontDoor`) just leaves them undefined; existing code paths that don't check them are unaffected.
- No `MapDef` field points at "the other map" for a door. The Academy's door and the training ground's exit are each just a tile list; `AcademyScene.checkDoor()` decides the target as `this.map.safe ? TRAINING_GROUND : ACADEMY`, hardcoded. This matches the PRD's own description of both as temporary scaffolding, removed by slices 07 and 10 — a generic multi-map transition graph would be built for a feature that is about to be deleted.
- REQ-75's reachability check needed one addition, not a rewrite: the existing flood-fill in `validateObstacles` (unchanged) already fails if a sealed room's floor tiles become unreachable from the start tile — that already covers "every dorm reachable from every dorm." What it can't catch is a doorway or a dorm's spawn tile itself being walled over, since a walled tile stops being an "open tile" to check at all. `validateMapDoors()` in `state/maps.ts` adds that one missing check: no dorm spawn, front door tile or door tile may be a wall.
- The whelp placement loop in `AcademyScene.create()` branches once on `this.map.dorms`: with dorms, whelp `i` goes to the dorm owned by join index `i`; without them (the training ground), it falls back to the pre-existing `freeTileNear(spawn)` behavor. One whelp per room removes any need for the old "nearest free tile, skipping tiles other whelps hold" search inside a room.
- `checkDoor()` only looks at tile position and `respawn !== null` (down or not); it does not care whether a device is connected. A disconnected joystick simply leaves its whelp wherever it was (existing `movePlayers` behavior), which already produces the PRD's edge case for free: the group can't use a door until that whelp is back on it, except when it already was.
- `joinParty` (the mid-game join's party function) was deleted along with its test, since REQ-77 removes its only caller and nothing else used it.
- The Academy layout is hand-authored placeholder geometry (two small helper functions, `wallRing` and `floor`, inside `config/academy.ts`) rather than real art: four 4x3 rooms in the corners, walls with one two-tile doorway each, opening onto a central corridor down to the front door. Each dorm's floor and every door tile get a flat colour tint in `AcademyScene.drawMap()` — no new obstacle kind or sprite was needed.

**Patterns introduced:**
- `DormRoom` (`src/config/academy.ts`): `owner`, `tiles`, `spawn`. `ACADEMY_DORMS` is the four instances, by join index.
- `MapDef.doorTiles` (`src/config/maps.ts`): a few tiles that move the whole joined group to a hardcoded other map once everyone (nobody down) stands on them; `allInZone()` (`src/state/maps.ts`) is the pure check, covered by `tests/maps.test.ts`.
- `validateMapDoors()` (`src/state/maps.ts`): the walled-spawn/walled-door check layered on top of the existing general reachability check, not a replacement for it.

**Files changed:**
- `src/config/academy.ts` (new), `src/config/maps.ts` (`ACADEMY`, `MapDef.dorms`/`frontDoor`/`doorTiles`, the training ground's `doorTiles`)
- `src/state/maps.ts` (`validateMapDoors()`, `allInZone()`)
- `src/scenes/AcademyScene.ts` (dorm-based whelp placement, `checkDoor()`, dorm/door floor tints in `drawMap()`; `handleJoins()`, `joinNewWhelp()` and the join message/text removed)
- `src/scenes/LobbyScene.ts` (starts `AcademyScene` with `map: ACADEMY`)
- `src/state/party.ts` (`joinParty()` removed, now unused)
- `tests/maps.test.ts`, `tests/party.test.ts`

**Links:** [PRD: Academy and Trials 03](../../docs/prds/completed/academy-and-trials-03-academy-hub-map.md), [series overview](../../docs/prds/completed/academy-and-trials.md)
