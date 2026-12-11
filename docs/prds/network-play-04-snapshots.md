# PRD: Network play 04: Snapshots

Status: draft. 2026-12-02

### Problem
A joiner's controls reach the host, but the joiner sees nothing of the game.

### Goal
The host sends a snapshot of everything a joiner draws, at a fixed rate. A joiner draws the latest one on the same map, camera and HUD as the host, and runs no game rule.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](network-play.md).

### Product Fit
The fourth slice of [Network play](network-play.md), and the one that decides how cheap a later server-run game will be: the snapshot is plain data and the joiner only draws.

### User Journeys Affected
A joiner sees the host's game on its own screen, smoothly, and a notice when the host goes quiet.

### Scope
**In scope**
- A pure snapshot builder over the host's world, plain serializable data with no Phaser object.
- Sending it at a fixed rate through the relay.
- A joiner scene that draws it with the same entities, camera and HUD.
- Smoothing between two snapshots and the connection-lost notice.

**Out of scope**
- Menus and pages on a joiner (slice 05).
- Prediction.
- Compression, deltas and anything to save bandwidth, unless the numbers show a need.

### Requirements
Copied from the [overview](network-play.md), where the IDs are provisional until built.

- **REQ-NET-15** The host builds a snapshot of everything a joiner draws: whelps, creatures, minions, bodies, projectiles, fixtures, the phase and the HUD values. It is plain serializable data with no Phaser object in it.
- **REQ-NET-16** The host sends a snapshot at a fixed rate, and a joiner draws the latest one on the same map, camera and HUD as the host. A joiner runs no game rule.
- **REQ-NET-17** A joiner smooths movement between snapshots, and shows a "connection lost" notice when none has arrived for a set time.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **A joiner runs no rule.** Everything it draws comes from the snapshot, and everything a later feature draws goes in the snapshot, not in a scene field.
- **The host's tab in the background** slows everyone. The host is warned and the heartbeat tolerates it.
- **A late joiner** gets the next snapshot as its first picture.
- **The snapshot's size** grows with the world. Measure it, and note the number in the learnings entry.
- **This slice is large.** If it touches more than about six source files when started, split it: the builder and its tests first, then the joiner's scene.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-NET-15 | Tests: a snapshot holds no function or Phaser object and survives a round trip through JSON. |
| REQ-NET-16 | By eye on two browsers: a joiner sees the same game as the host, with the same map, camera and HUD, and no rule runs on it. |
| REQ-NET-17 | By eye: movement looks smooth, and pausing the host's tab shows the connection-lost notice. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- Is about 20 snapshots a second right? To tune on a real connection.

### Where to start
Build after [Controls over the wire](completed/network-play-03-controls-over-the-wire.md) has merged.
- `references/documents/academy-scene.md`: the map of `src/scenes/AcademyScene.ts`, including *Where things live* and the per-run lists (`projectiles`, `fireballs`, `bodies`, `minions`). The snapshot is those lists, the creatures, the whelps and their HUD values, and the phase.
- `src/entities/`: `Whelp.ts`, `Hud.ts`, `Obstacles.ts` are the drawing a joiner reuses. Entities take plain state in and show it, so a joiner feeds them from the snapshot.
- `src/state/camera.ts` and `src/state/hud.ts`: the pure camera and HUD layout the joiner shares.
- New: `src/state/snapshot.ts` (pure, with `tests/snapshot.test.ts`), `src/scenes/RemoteScene.ts` for the joiner, and the snapshot message in the relay's reference document.
