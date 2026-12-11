# PRD: Network play 04b: Snapshots drawn

Status: draft. 2026-12-12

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
- **REQ-DRAW-2** The joiner's scene sends the controls of its claimed devices every `CONTROLS_SEND_MS`, exactly as the Playing screen did, through one shared pump, and the menu button on any live device still leaves the session. The Playing screen is gone: starting goes straight to the host's world, which says it is waiting until the first snapshot arrives.
- **REQ-DRAW-3** The events in a snapshot are played once each by tick, never twice and never for a tick the joiner has passed, and one that is stale is skipped.
- **REQ-DRAW-4** A whelp and a creature, which have an identity in the snapshot (a seat and a spawn index), are drawn from where the older snapshot had them to where the newer has them, over one interval after the newer arrives, and held at the newer when none comes. Things with no identity (minions, bodies, shots) are drawn where the newest snapshot has them. A thing that appears or vanishes between two is drawn or removed at once. A move of more than 96 pixels (a respawn, a teleport) is not blended.
- **REQ-DRAW-5** When no snapshot has arrived for `SNAPSHOT_LOST_MS` the joiner shows a "connection lost" notice over the last picture, and removes it when the next arrives. The session closing goes to the mode screen as before.
- **REQ-DRAW-6** The HUD on a joiner shows every whelp's strip from the snapshot with the same layout as the host, and the strips of the seats this browser holds say "You" for a few seconds. For that the host's `started` message carries the party: for each member in order, the relay seat it is played from, or -1 for a seat on the host's own screen.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **A snapshot for a map the joiner does not have** shows a message and leaves the scene, and does not throw.
- **A Trial begins or ends.** The host's map changes, and the joiner rebuilds its world for the new one.
- **Not drawn yet.** The skill's charge marker and the aim marker are not in the snapshot, so a joiner does not see its own charge or aim line. The HUD shows the cooldown, and the burst, flash and swing events show the effects.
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
| REQ-DRAW-4 | Tests: the blend at the start, middle and end of an interval, the hold past the end, a thing the older snapshot did not have, and a jump past the distance. By eye: movement looks smooth. |
| REQ-DRAW-5 | Tests: the notice shows after the time and clears on the next. By eye: pausing the host's tab shows it. |
| REQ-DRAW-6 | By eye: strips show for every whelp, and the joiner's own are marked. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- `SNAPSHOT_LOST_MS` (about 1500 ms) and the blend's jump distance are numbers to tune on a real connection.
- Which of the host's entities needed to take plain state in is recorded in the learnings entry: a whelp gained `showRemote`, and the map's ground moved into a shared `drawMapBase`.

### Where to start
Build after [Snapshots sent](completed/network-play-04a-snapshots-sent.md) has merged.
- **The scene:** `src/scenes/RemoteScene.ts` (new). `AcademyScene.create` is the model for the setup (`drawMap`, the two cameras, `layoutHud`, `followWhelps`), and its ground now lives in `src/entities/MapBase.ts` for both.
- **Pure:** `src/state/drawPlan.ts` (`planFrame`), `src/state/blend.ts` and `src/state/worldNames.ts` (the known tables, looked up through a `Map`), with `tests/draw-plan.test.ts`. `readWhelp` in `src/state/snapshot.ts` turns a whelp row into a whelp.
- **Entities:** `Whelp.showRemote` places a whelp from a snapshot; the others (`Creature`, `MinionView`, `BodyView`, `Projectile`, `Fireball`, `GroundLoot`, `HudStrip`, `GoalPanel`) already take plain state.
- **Controls:** `src/net/controlsPump.ts`, moved out of `JoinScene`, which now hands over at the host's start (`started` with the `party`).
- **Hand-off:** no relay change in this slice. It needs 04a's relay (0.15.0) to be live to try over the real relay.
