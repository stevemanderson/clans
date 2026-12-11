# PRD: Network play 04b: Snapshots drawn

Status: draft. 2026-12-11

### Problem
After [04a](completed/network-play-04a-snapshots-sent.md) a joiner holds the latest snapshot of the host's game and shows only a counter. It cannot see the game it is playing.

### Goal
A joiner draws the latest snapshot on the same map, camera and HUD as the host, runs no game rule, smooths movement between snapshots, and shows a notice when the host goes quiet.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The second half of the fourth slice of [Network play](network-play.md). It is where "a joiner is a screen" becomes true. It keeps the rule the later slices depend on: everything a joiner draws comes from the snapshot, and everything a later feature draws goes in the snapshot, not in a scene field.

### User Journeys Affected
The joiner's Playing screen becomes the game: the host's Academy or Trial, the joiner's own whelps among the others, the HUD strips and the Trial's goals. The joiner still has no menus (slice 05).

### Scope
**In scope**
- A joiner scene that builds the map from the snapshot's map id and draws whelps, creatures, minions, bodies, projectiles, fireballs, enemy projectiles, ground drops and the HUD from the latest snapshot, using the entities the host uses.
- Playing the events the snapshot carries, once each.
- Smoothing between the two latest snapshots, and the connection-lost notice.
- The camera and the HUD layout shared with the host's.
- Sending the controls from the new scene, as the Playing screen does now.

**Out of scope**
- Menus, pages and the Trial flow for remote seats (slice 05). Their buttons still send nothing.
- A joiner's own mouse aim, which needs this picture and is a later addition, and prediction.
- Leaving, rejoining and the host quitting (slice 06).

### Requirements
- **REQ-DRAW-1** The joiner has a scene that loads the map the snapshot names and draws everything in the latest valid snapshot with the same entities, textures, draw order, camera and HUD layout as the host's Academy. It runs no game rule: no movement, combat, creature, skill, loot or timer code, and it reads no other scene's fields. A thing absent from a snapshot is gone from the screen.
- **REQ-DRAW-2** The joiner's scene sends the controls of its claimed devices every `CONTROLS_SEND_MS`, exactly as the Playing screen does now, and the menu button still leaves the session.
- **REQ-DRAW-3** The events in a snapshot are played once each by tick, never twice and never for a tick the joiner has passed, and one that is stale is skipped.
- **REQ-DRAW-4** Between two snapshots the joiner draws each moving thing at its position blended from the two latest by the time since the older arrived, held at the newest when no newer snapshot comes. A thing that appears or vanishes between two is drawn or removed at once. A jump larger than a set distance (a respawn, a teleport) is not blended.
- **REQ-DRAW-5** When no snapshot has arrived for `SNAPSHOT_LOST_MS` the joiner shows a "connection lost" notice over the last picture, and removes it when the next arrives. The session closing goes to the mode screen as before.
- **REQ-DRAW-6** The HUD on a joiner shows every whelp's strip from the snapshot with the same layout as the host, and marks the strips of the seats this browser holds.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **A snapshot for a map the joiner does not have** shows a message and leaves the scene, and does not throw.
- **A joiner's frame rate** differs from the host's, so it draws as often as its own screen refreshes from the blend and never waits for a snapshot.
- **A phase with no world** (Trial select, results, countdown) draws what the host draws for it, as far as the snapshot carries it. The pages themselves are slice 05, and until then the joiner sees the world frozen behind them.
- **A hostile host.** 04a's checker bounds every number and length but accepts any short string. The joiner looks up a map name, enemy type, item, clan, facing or phase only after checking it is a key of the known table, and refuses the snapshot on a miss, so `"constructor"` or `"__proto__"` never reaches a lookup. A notice is drawn as printable text only. A flash on a creature index the list does not have, a whelp seat given twice and a creature index given twice are ignored.
- **A large crowd** is limited by 04a's budget, not here: the host cuts the least valuable lists to fit before it sends.
- **The host's tab in the background** slows the snapshots, and the notice shows it.
- **Same screen is untouched.** Entities gain no new rule, and any change to one is a way to take plain state in.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-DRAW-1 | By eye on two browsers: a joiner sees the same map, whelps, creatures, projectiles and HUD as the host. A test builds the draw plan from a snapshot (the pure part) and checks it against the snapshot's lists. |
| REQ-DRAW-2 | By eye: a joiner walks, aims, attacks and uses its skill from the new scene, and the menu button leaves. |
| REQ-DRAW-3 | Tests: the events of two snapshots in order play once each, a repeated tick plays nothing, and a stale one is skipped. |
| REQ-DRAW-4 | Tests: the blend at the start, middle and end of an interval, the hold past the end, a new and a gone thing, and a jump past the distance. By eye: movement looks smooth. |
| REQ-DRAW-5 | Tests: the notice shows after the time and clears on the next. By eye: pausing the host's tab shows it. |
| REQ-DRAW-6 | By eye: strips show for every whelp, and the joiner's own are marked. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- `SNAPSHOT_LOST_MS` (about 1500 ms) and the blend's jump distance are numbers to tune on a real connection.
- Which of the host's entities need to take plain state in where they now read a scene field is found by building this, and recorded in the learnings entry.

### Where to start
Build after [Snapshots sent](completed/network-play-04a-snapshots-sent.md) has merged.
- **The scene:** `src/scenes/AcademyScene.ts` `create` for how the map, camera and HUD are set up (`drawMap`, `fitCamera`, `layoutHud`, the HUD camera's ignore list) and `updateHud` and `followWhelps`; `references/documents/academy-scene.md` for the map of it.
- **The entities:** `src/entities/Whelp.ts`, `Creature.ts`, `Minion.ts`, `Body.ts`, `Projectile.ts`, `Fireball.ts`, `GroundLoot.ts`, `Hud.ts` and `Obstacles.ts`, and `src/state/camera.ts`, `hud.ts` and `draw-order.ts`.
- **New:** `src/scenes/RemoteScene.ts`, a pure `src/state/blend.ts` and `src/state/drawPlan.ts` with their tests, and the scene registered with the game's scene list.
- **The joiner today:** `src/scenes/JoinScene.ts` `stepPlaying`, whose sending moves to the new scene, and the holder of the latest snapshot from 04a.
