# PRD: Clan skills 02: Cursed and Fireball

Status: completed. 2026-12-01

### Problem
There are two clans and neither is magical. The design's third clan, the Cursed, is built around necromancy and has no home in the game yet.

### Goal
A third clan, Cursed, joins the lobby choice. Its skill is Fireball: charge for three seconds, steer, and release to throw a ball that bursts on what it hits.

### Users & Roles
- **Players** who want a magic clan.
- **Designer (Steve):** the clan table and skill table grow by one entry each, plus one new skill kind.

### Product Fit
Gives the Cursed their first identity and proves the skill table takes a second kind. Necromancy itself (Raise Dead, lingering bodies) is a later series.

### User Journeys Affected
The lobby's clan choice has a third entry, and play gains Fireball.

```mermaid
flowchart LR
    pick[Lobby: clan choice] --> cursed[Cursed locked]
    cursed --> charge[Hold SKILL 3 s, steer with the move stick]
    charge --> release[Release]
    release --> ball[Fireball flies along the aim]
    ball --> burst{Hit a creature or a wall, or out of reach}
    burst --> damage[Every living creature in the burst takes damage]
```

### Scope
**In scope**
- The Cursed clan in the clan table, with a colour, and the lobby's clan choice.
- A `projectile-burst` skill kind and the Fireball skill.
- A fireball projectile and burst drawn on the map.

**Out of scope**
- Raise Dead, corpses and any Cursed clan attribute.
- A burn or other status effect on the burst.
- The fireball's damage to whelps: it hurts creatures only.

### Requirements
- **REQ-147 Cursed clan.** A third entry in the clan table: id `cursed`, name Cursed, no attributes, and the skill Fireball. Its body and marking colours are distinct from Shadow, Drone, the brute, the four join colours and the three effect colours. The lobby's clan choice wraps over three clans, and the Stats tab names it.
- **REQ-148 Projectile-burst kind.** A second skill kind, `projectile-burst`, with a damage multiplier on the whelp's Attack total, a speed in pixels per second, a reach in tiles and a burst radius in tiles. It is checked at startup with the rest of the table.
- **REQ-149 Fireball.** Charge 3 s, cooldown 6 s, multiplier 2.5, speed 200 px/s, reach 8 tiles, burst radius 1.5 tiles.
- **REQ-150 Flight.** On use, one fireball starts at the whelp and flies along the aim. It bursts on the first living creature it touches, on the first wall, or at the end of its reach, using the projectile rules already in place for the bow ([Academy POC 14](../../../references/learnings/2026-11-29-academy-poc-14-melee-and-ranged-weapons.md)).
- **REQ-151 Burst.** The burst deals the whelp's Attack total times the multiplier, rounded down, to every living creature whose centre is within the burst radius of the burst point, the same amount to each. It rolls no weapon effect and no clan effect. The whelp is credited for kills, as for any hit.
- **REQ-152 Feedback.** The fireball is drawn in flight and the burst as a ring that fades, as map-space objects the HUD camera ignores. The ball in flight and the ring are removed with the scene.
- **REQ-153 Ownership.** A fireball in flight is cleared when its whelp respawns, as spit is. The burst does not hurt whelps.
- **REQ-154 Pure rules.** The burst's target choice and the fireball's start state are pure functions with tests. The flight reuses `stepProjectile`.
- **REQ-155 Lobby and party.** A party member of the Cursed clan gets Fireball in its skill slot. Tests that count clans or step through the clan choice are updated for three.

### Edge Cases & Constraints
- **A fireball fired while touching a wall** bursts at once at the whelp's feet.
- **A creature at the burst's edge** counts when its centre is on the radius.
- **A fireball on a Trial's last creature** completes the Trial as any defeat does.
- **Placeholders:** colours (a sickly green is the working idea) and all numbers are to be confirmed on screen and in play.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-147, REQ-155 | Tests: three clans, no duplicate id, every colour pair apart by a minimum distance. In the lobby: left and right cycle three and wrap. |
| REQ-148, REQ-149 | Tests: a bad burst field fails with the skill's name. |
| REQ-150, REQ-153 | Tests: the fireball stops on a creature, a wall and at its reach. In play: fire at a wall point blank, and respawn with one in flight. |
| REQ-151, REQ-154 | Tests: targets inside, on and outside the radius, rounding, no effects rolled, credit. In play: one ball takes out a clump of blobs. |
| REQ-152 | By eye: ball, ring, and nothing left behind. |
| All | `npm test` and `npm run build` pass. Drone's Power Swipe and plain attacks are unchanged. |

### Build notes
- `stepProjectile` now also returns `endAt`, where the projectile ended: the point it touched a creature, the last free point before a wall, or the clamped map edge or end of reach. The burst uses it. Existing projectile callers ignore it.
- Cursed is sea green `0x1f8a70` with pale mint markings `0xb6f2dc`. A test keeps its body at least 60 apart (RGB distance) from the join, effect, brute and other clan colours.

- The burst is not blocked by walls: a fireball that stops against a wall bursts at the last free point before it, and a creature within the radius on the far side is hurt too. A fireball already in flight when its whelp goes down keeps flying and bursts, as a bow's arrow does; it is cleared only when that whelp respawns.

### Open Questions
- **Cursed's colour and its attribute.** The attribute waits for necromancy.
- **Burn.** A fire effect beside poison, freeze and lightning would suit Fireball, and is a separate piece of work.

### Where to start
Build after [Skill slot and charge](clan-skills-01-skill-slot-and-charge.md) has merged.
- `src/config/clans.ts:35` (`CLANS`): add the entry after Drone, and set the skill id.
- `src/config/skills.ts` (new in slice 01): add the kind to the union and the Fireball entry. `validateSkills` takes the new kind.
- `src/scenes/AcademyScene.ts`: `useSkill` (slice 01) gets a branch per kind. `fireProjectile` (`:828`) and `stepProjectiles` (`:841`) are the model: add a list of live fireballs beside `this.projectiles`, and call the burst where a projectile's step ends. `clearProjectilesOf` (`:926`) clears them on respawn.
- `src/state/projectile.ts:9` (`createProjectile`, `stepProjectile`): reuse. The burst's target choice goes in `src/state/skill.ts`.
- `src/entities/Projectile.ts` is the model for the ball, and `src/entities/SwingArc.ts` for the ring.
- `tests/clans.test.ts` for the counts and colours.
