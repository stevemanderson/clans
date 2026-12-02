# PRD: Raise Dead 01: Lingering bodies

Status: completed. 2026-12-01

### Problem
A defeated creature is hidden the instant its HP reaches zero, so a fight leaves no trace, and nothing exists for a necromancer to raise.

### Goal
A defeated creature leaves a body where it fell. The body lingers for a short while, then fades and goes.

### Users & Roles
- **All players**, who see the bodies. Nothing yet uses them.

### Product Fit
The first step of [Raise Dead](../raise-dead.md), and a small change to how a fight reads on its own.

### User Journeys Affected
Play only.

```mermaid
stateDiagram-v2
    [*] --> Lingering: a creature is defeated
    Lingering --> Fading: only the last seconds are left
    Fading --> [*]: time runs out
    Lingering --> [*]: the scene ends
```

### Scope
**In scope**
- A body for every creature defeated, on any map with creatures, in a Trial or not.
- Its drawing, its time and its fade.
- The pure rules and config for them.

**Out of scope**
- Anything that uses a body (slice 03).
- A body for a whelp.
- Bodies carrying loot.

### Requirements
- **REQ-162 Bodies.** When a creature is defeated, whatever dealt the blow (a hit, poison or a skill), a body is made at the place it fell. It holds the creature's enemy type and its position, and has its own list in the scene, apart from the creature list.
- **REQ-163 Time.** A body lingers for `BODY_LIFETIME_SEC` (15 s to start) and is then removed. The time is config in `src/config/body.ts`, and the check at startup rejects a time of zero or less.
- **REQ-164 Drawing.** A body is drawn at its position as the creature's sprite, dimmed and flattened, below living creatures and whelps. It has no hit bar and no effect glow. In the last `BODY_FADE_SEC` (3 s to start) its opacity falls to zero. It is a map-space object the HUD camera ignores.
- **REQ-165 Frozen with play.** The time does not run while the pause menu, a chest, the shop, the Trial select menu, the countdown or a results screen holds play still, as for creatures and projectiles.
- **REQ-166 Respawning creatures.** In a map where a defeated creature comes back after a delay, its body stays until its own time runs out, whether or not the creature has already returned. The body and the new creature are separate.
- **REQ-167 Trials unchanged.** A defeated monster stays down for the goal count, the results and the rewards, as before. Bodies change none of them.
- **REQ-168 Pure rules and tests.** A body's creation, the step of its time and its opacity are pure functions in `src/state/body.ts`, with tests: one body per defeat and none twice for one creature, the time running out, the fade's start and end, and no change to the creature's state.

### Edge Cases & Constraints
- **Two bodies on one spot** draw over each other, and each keeps its own time.
- **A body under a living creature** is drawn below it, so it never hides it.
- **A scene restart** (back to the Academy, a new Trial) clears every body.
- **A defeat on the frame a Trial ends** may leave a body that is cleared with the scene. Nothing waits on it.
- **The count** of bodies is bounded by the monsters on a map and the time, so no cap is needed. If a map ever has hundreds, add one.
- **Placeholders:** the time and the fade are starting values.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-162, REQ-168 | Tests: each defeat makes one body at the creature's position holding its type; the same defeat does not make a second. In play: kill a blob with a sword, with poison and with Lightning, and a body appears each time. |
| REQ-163 | A test of the step: gone at the end of its time, not before. The check rejects a time of zero. |
| REQ-164 | By eye: dimmed, below the creatures, fades over the last seconds, absent from the HUD strips. |
| REQ-165 | In play: open the pause menu over a fresh body for longer than its time, and close it: the body is still there. |
| REQ-166 | In the training ground, kill a blob and let it return: its body is still there until its time is up. |
| REQ-167 | The goal panel's counts and the results are the same as without bodies. |
| All | `npm test` and `npm run build` pass. |

### Build notes
- `bodyOnDefeat(creature)` is the one place that decides a body is made: it returns null for a creature that is up or already defeated, and the scene calls it just before it records the defeat in `settleDefeats`, so one defeat leaves one body.
- The body reuses the creature's own texture (`creatureTextureKey` in `src/entities/Creature.ts`), tinted grey and scaled to 45% of its height, and sits at depth 8, below the creatures (9).

### Open Questions
- **How long should bodies linger?** 15 s is a guess. Raise Dead's charge and the length of a fight should set it.

### Where to start
- `src/scenes/AcademyScene.ts`, `settleDefeats`: the `if (!c.defeated && c.hp <= 0)` branch, where `c.defeated = true` is set, is the one place every defeat passes through. Make the body there. The scene's lists are declared beside `this.projectiles`, and reset in `create` (`this.projectiles = []`).
- `update` in the same file: step the bodies after the menu gate (so they freeze with play), beside `this.stepProjectiles`.
- `src/entities/Creature.ts`: the sprite texture is made by `ensureSpriteTexture`, keyed by body colour; the body can reuse that texture. New `src/entities/Body.ts` models its drawing on `Creature` and on `src/entities/SkillCharge.ts` for the HUD-camera ignore (`this.hudCamera.ignore(...)`, as in `addWhelp`).
- New `src/config/body.ts` and `src/state/body.ts`; model the check and tests on `src/state/respawn.ts` and `tests/respawn.test.ts`. Add the test to the `test` script in `package.json`.
