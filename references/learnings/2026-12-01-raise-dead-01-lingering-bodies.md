# Raise Dead 01: Lingering bodies — 2026-12-01

**What was built:** A defeated creature leaves a body where it fell, whatever dealt the blow (a hit, poison, Fireball or Lightning). The body lingers for 15 seconds, drawn as the creature's sprite grey and flattened below the living creatures, and fades over its last 3 seconds. It works in Trials and elsewhere, and changes no goal, result or respawn. Nothing uses a body yet: slice 03 raises them.

**Key decisions:**
- **A body is not a creature.** It has its own list in the scene (`bodies`, each a state and a `BodyView`). The creature list is indexed by Trial goals, kill credit and respawn timers, so a body never joins it, and a creature that comes back after its delay is a new creature beside the old body.
- **One decision point.** `bodyOnDefeat(creature)` returns a body only for a creature that is at 0 HP and not yet defeated. The scene calls it in `settleDefeats` just before it sets `defeated`, the single place every defeat passes through, so a second body for one defeat cannot happen.
- **The time freezes with play for free.** Bodies are stepped after the menu gate in `update`, so the pause menu, chest, shop, Trial select, countdown and results screens all stop them with everything else.
- **Fade is derived, not stored.** `bodyOpacity(body)` is 1 until the last `BODY_FADE_SEC` and then `leftSec / fade`, so the view needs only the body's time left.
- **Reused texture.** `creatureTextureKey` exposes the creature's own colour texture, so a boss's body takes its colour with no new art.

**Patterns introduced:**
- `src/config/body.ts` (`BODY_LIFETIME_SEC`, `BODY_FADE_SEC`), `src/state/body.ts` (`createBody`, `bodyOnDefeat`, `stepBodies`, `bodyOpacity`, `validateBodyConfig`), `src/entities/Body.ts` (`BodyView`).
- `leaveBody` and `stepBodyTimes` in `AcademyScene`; the check runs with the other startup checks.

**Files changed:**
- `src/config/body.ts`, `src/state/body.ts`, `src/entities/Body.ts` (all new)
- `src/entities/Creature.ts` (`creatureTextureKey`), `src/scenes/AcademyScene.ts`
- `tests/body.test.ts` (new, added to `npm test`)

**Links:** [PRD Raise Dead 01](../../docs/prds/completed/raise-dead-01-lingering-bodies.md), [Raise Dead series](../../docs/prds/completed/raise-dead.md), [Clan skills 03](2026-12-01-clan-skills-03-shadow-lightning.md)
