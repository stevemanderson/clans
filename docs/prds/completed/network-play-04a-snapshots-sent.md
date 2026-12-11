# PRD: Network play 04a: Snapshots sent

Status: completed. 2026-12-11
### Problem
A joiner's controls reach the host, but nothing comes back: the host never says what the world looks like, and the relay could not carry it. The host's connection may send 60 messages a second, and a snapshot for each of three joiners at 20 a second is the whole allowance, with the heartbeat and the lobby still to go.

### Goal
The host builds a plain snapshot of everything a joiner will draw, about 20 times a second, and sends each one to every joiner in a single message through the relay. A joiner keeps the latest one it has checked. Nothing is drawn yet: [04b](../network-play-04b-snapshots-drawn.md) draws it. The by-eye check here is that a joiner's Playing screen shows the pictures arriving.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](../network-play.md).

### Product Fit
The first half of the fourth slice of [Network play](../network-play.md), split in two because the whole is too large for one pass. This half decides how cheap a later server-run game will be: the snapshot is plain data and a joiner will only draw it. It also fixes the one thing that could end the slice early, the size, by measuring it before any scene is built on it.

### User Journeys Affected
A joiner's Playing screen says how many pictures of the host's game have arrived and how long ago the last one came, so the stream can be seen working. No other screen changes, and a game with no joiners sends nothing.

### Scope
**In scope**
- A pure snapshot builder, and the plain data type it builds, with a checker a joiner runs on what it receives.
- A relay rule that sends one host message to every joiner (a broadcast), with its tests and its entry in the reference.
- The host sending a snapshot at a fixed rate while the game runs and a joiner is in the session.
- A joiner keeping the latest valid snapshot, and the Playing screen's counter.
- A size budget with a test, and the measured number in the learnings entry.

**Out of scope**
- Drawing anything from a snapshot, smoothing and the connection-lost notice (04b).
- Menus and pages for remote seats (slice 05).
- Deltas, compression and prediction, unless the measured size shows a need. The budget is the trigger.

### Requirements
- **REQ-SNAP-1** The host builds a snapshot of everything a joiner will draw: the tick, the phase (Academy, Trial select, countdown, a Trial, results) and the Trial's timer and goals; every whelp with its relay seat, position, aim, whether it is down, its effects and the values the HUD shows (hit points, XP and level, gold, the skill's cooldown and charge); every live creature, minion, body, projectile, fireball, enemy projectile and ground drop; and the notice text. It is plain data: no Phaser object, function, `undefined`, `NaN` or `Infinity`, so it survives `JSON.stringify` and `JSON.parse` unchanged. The map, its tiles and its fixtures are not in it, since a joiner builds them from the map's id.
- **REQ-SNAP-2** One-shot happenings since the last snapshot, the weapon swing, a hit flash and a skill's burst ring, ride in the snapshot as a short list of events, at most 16 a snapshot. Each is in exactly one snapshot, so a joiner plays it once and it needs no tick of its own. Nothing a joiner draws comes from anywhere else.
- **REQ-SNAP-3** A snapshot is encoded compactly: positions in whole pixels (the entities draw rounded positions), directions in whole degrees, every list as rows (arrays) and not as objects with repeated names, and nothing the joiner can rebuild. Its encoded size has a budget of 3800 bytes, below the relay's 4096-byte limit with room for the message's own wrapper (about 80 bytes). It is measured in a test on every map with a full party of four and every list at a deliberately extreme count (12 minions, 16 bodies, 24 shots, 16 drops, 16 events, every effect on). The test fails above the budget, and its figures go in the learnings entry: about 700 bytes in a typical game and about 3600 in the extreme one. A snapshot over the budget is a decision for the owner, not something to truncate silently.
- **REQ-SNAP-4** A host message that names the seat `"all"` goes once to each joiner connection (not once per seat a joiner holds), as a `forward` with `fromSeat` null and `toSeat` null. A joiner cannot use it: its message still goes only to the host, and any seat it names is ignored. The limits and the rate count apply as before. The wire, the core, the client's `sendToAll` and the reference all gain it, and the relay's reference test fails when they drift.
- **REQ-SNAP-5** While the game runs and at least one joiner holds a seat, the host sends a snapshot every `SNAPSHOT_SEND_MS` (50 ms) in one broadcast message, whether or not a page is open and whether or not anything moved. It sends nothing when no joiner is in the session, and when the session is not the host's (a local game).
- **REQ-SNAP-6** A joiner treats a snapshot as untrusted: it checks the shape, the counts, the types and the ranges, and keeps only a valid one with a tick newer than the last. A message that is not a snapshot, or is invalid, or is older, changes nothing. The Playing screen shows how many snapshots have arrived and the age of the last.
- **REQ-SNAP-7** The snapshot message and the broadcast are in the generated message reference, and a test fails when it is stale.

The across-the-series requirements in the overview (REQ-NET-23, REQ-NET-24) apply to this slice too.

### Edge Cases & Constraints
- **The relay's rate.** One broadcast is one message to the relay however many joiners there are, so a snapshot every 50 ms costs the host 20 of its 60 a second. The controls a joiner sends are 20 a second as before.
- **A larger world than the budget.** A map with more live things than the budget allows fails the size test. Then the owner picks: raise the relay's limit, cap and drop the farthest, or send deltas. The slice does not choose.
- **A hostile host.** A joiner's checker holds up against anything the host sends: wrong types, huge numbers, long lists, and a tick that goes backwards. It never throws and never keeps more than the caps allow.
- **A late joiner** is sent the next snapshot, as everyone is. There is nothing to catch up.
- **A joiner leaving or joining mid-game** changes who the broadcast reaches and nothing else here; slice 06 handles the rest.
- **The host's tab in the background** slows everyone, since the browser slows the host's timers. The heartbeat is already from a worker, and the snapshot rate drops with the tab. 04b's notice shows it.
- **Same screen is untouched.** The builder reads the world and never writes it, and a game with no joiners pays nothing.
- **Security.** The relay change is a new way to reach every joiner, so the audit covers that a joiner cannot use it and that the limits still hold. The checker on the joiner is the host-to-joiner trust boundary, so the audit covers it too.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-SNAP-1 | Tests: a snapshot of a built world holds no function or Phaser object, round-trips through JSON to an equal value, and holds every whelp, creature, minion, body, projectile, fireball, enemy projectile and drop that is live, and none that is defeated or gone. |
| REQ-SNAP-2 | Tests: events are listed by kind, cleared after a take, and capped at 16 with the oldest dropped. |
| REQ-SNAP-3 | Test: every map's extreme world is within 3800 bytes, as a frame under the relay's 4096, and the figures are printed. |
| REQ-SNAP-4 | Relay tests: a host's `"all"` reaches each joiner connection once, a joiner's `"all"` goes only to the host, a bad seat is still an error, and the rate and size limits count it. |
| REQ-SNAP-5 | Test against the real relay: a host with two joiners sends at the rate and neither is dropped, and no joiner means no message. By eye on two browsers: the counter on the joiner's Playing screen rises about 20 a second. |
| REQ-SNAP-6 | Tests: wrong types, long lists, huge and non-finite numbers, an old tick and a message that is not a snapshot are refused, and the latest valid one is kept. |
| REQ-SNAP-7 | `tests/relay.test.ts` fails when the committed reference differs from the generator. |
| All | `npm test` and `npm run build` pass. |

### Open Questions
- The 3800-byte budget was set after the first measurement (the owner chose it over capping the lists or raising the relay's limit). If a snapshot of the real game is ever over it, the slice stops and asks.
- About 20 a second (50 ms) is a number to tune on a real connection.
- The relay gains a rule, so the relay image is rebuilt and redeployed (0.15.0) before the joiner can receive anything over the real relay. The user builds and pushes it, as for 0.14.0.

### Where to start
Build after [Controls over the wire](network-play-03-controls-over-the-wire.md) has merged.
- **The relay:** `src/relay/core.ts` `onMessage` (the host branch, near the `named` seat), the `message` event in the wire and `server/wire.ts`, and `RelayClient.sendToSeat` in `src/net/client.ts` as the model for a `sendToAll`. Tests follow `tests/relay.test.ts` and the real-relay setup in `tests/net-input.test.ts`. The reference is `src/relay/relay-doc.ts`.
- **The world:** `references/documents/academy-scene.md` for the per-run lists, and the fields of `AcademyScene` (`players`, `creatureStates`, `minions`, `bodies`, `projectiles`, `fireballs`, `enemyProjectiles`, `groundLoot`, `phase`, `trialSeconds`) for what to read. The views already take plain state: `Creature.show(state)`, `Projectile.show(state)`, `MinionView.show(state)`, `BodyView.show(body)`, `HudStrip.update(stats, ready, effects, cooldown)`.
- **New:** `src/state/snapshot.ts` (the type, `buildSnapshot` over a plain world view the scene fills in, `parseSnapshot` for the joiner, `SNAPSHOT_DOCS`) and `tests/snapshot.test.ts`.
- **The host sends:** at the end of `AcademyScene.update` (at its top, before the gates, so a frozen game still sends), with the clock kept in the scene. `CONTROLS_SEND_MS` and `REMOTE_STALE_MS` are in `src/config/net.ts`, so add `SNAPSHOT_SEND_MS` and the budget there.
- **The joiner keeps it:** `src/scenes/JoinScene.ts` `stepPlaying`, which already owns the client's `onForward` while playing, and a small holder module for the latest snapshot that 04b's scene reads.
- **Hand-off:** this slice changes the relay, so say so when it merges: a release (0.15.0) and the relay deployment in arbres are the user's.
