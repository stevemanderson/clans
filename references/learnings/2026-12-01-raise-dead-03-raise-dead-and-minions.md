# Raise Dead 03: Raise Dead and minions — 2026-12-01

**What was built:** Cursed's second skill, Raise Dead, and the minions it raises. Charging shows a ring 4 tiles ahead along the aim, steered by the move input. Releasing raises up to 3 of the bodies in the 3-tile ring, nearest the centre first, as minions: each has half its type's HP (rounded up), lasts 20 seconds, goes for the nearest creature it can see within 6 tiles, hits it on contact about once a second, and otherwise follows its whelp. A whelp can have 3 minions at once. A use that raises nothing flashes the ring out and starts no cooldown. Cursed's skill list is now Fireball (the start) and Raise Dead, so the Stats tab's Skill row from slice 02 is live.

**Key decisions:**
- **A minion is not a creature.** It has its own list (`minions`, each a state, a `MinionView` and the owning `Player`), apart from the creature list and the bodies, so Trial goals, kill credit and respawn timers are untouched (REQ-180). Creatures never target or hit a minion, and a minion takes no damage, so its only end is its time or its whelp going down.
- **Credit goes to the whelp.** A minion's hit goes through `hitCreature` (so the creature's Defence counts) and pushes `{ creature, by: owner.whelp }` onto the frame's hits. XP, loot and Trial goals follow as if the whelp had struck. Minions are stepped before the frame's hits are credited. A creature a minion defeats leaves a body like any other, so a chain is possible and bounded by the limit and the lives.
- **Everything about a minion's step is pure.** `stepMinion` takes the minion, its whelp's position, the creatures, the frame time and an env (bounds, obstacle check, blocked tiles), and returns the new state, the creature hit and the raw damage. The scene does the damage, the flash and the credit. A minion with its time spent returns null and lands no last hit.
- **The use returns whether it did anything.** `useSkill` returns false only for Raise Dead with nothing to raise (no body in the ring, or the limit full). The scene then sets the skill's cooldown back to zero, so the charge is spent but the cooldown is not, and the ring flashes out in grey.
- **Only bodies the whelp can see rise.** `raisedBodies` takes a `reachable(position)` predicate, which the scene fills with a clear line from the whelp, so a ring past a wall does not raise what is behind it. A creature at 0 HP but not yet marked defeated this frame is skipped by a minion's target and contact checks, so it cannot waste a hit on one already dead.
- **The refund is one pure function.** `refundCooldown(state)` in `state/skill.ts` is what the scene applies to a use that did nothing, so the rule is tested.
- **Bodies are consumed by index.** `raisedBodies` returns indices into the body list, sorted by distance to the ring's centre (the lower index first on a tie) and cut to the most raised and the free places. The scene destroys those bodies' views and filters them out in one pass.
- **Following uses the chase speed.** The first PRD said roam speed, but that is slower than a whelp, so a minion would be left behind. Minions crumble with no body when their whelp goes down (`clearMinionsOf` in `settleDefeats`) and when their time runs out.
- **The marker knows two numbers.** `skillMarkerTiles` and `skillRingTiles` give the charge marker's length and the ring at its end for any skill, so `SkillCharge.show` takes an optional ring radius and the other skills draw as before.

**Patterns introduced:**
- `RaiseSkill` and the Raise Dead entry in `src/config/skills.ts`; `src/config/minion.ts` (sight, follow distance, fade, colours).
- `src/state/minion.ts` (`raiseCentre`, `raisedBodies`, `createMinion`, `minionHitDamage`, `nearestTarget`, `stepMinion`); `skillMarkerTiles` and `skillRingTiles` in `src/state/skill.ts`.
- `MinionView` in `src/entities/Minion.ts`; `playBurstRing` takes a colour.
- `raiseDead`, `stepMinions` and `clearMinionsOf` in `AcademyScene`.

**Files changed:**
- `src/config/skills.ts`, `src/config/clans.ts`, `src/config/minion.ts` (new), `src/state/skill.ts`, `src/state/minion.ts` (new)
- `src/entities/Minion.ts` (new), `src/entities/SkillCharge.ts`, `src/entities/Fireball.ts`, `src/scenes/AcademyScene.ts`
- `tests/minion.test.ts` (new, added to `npm test`), `tests/skill.test.ts`

**Links:** [PRD Raise Dead 03](../../docs/prds/completed/raise-dead-03-raise-dead-and-minions.md), [Raise Dead series](../../docs/prds/completed/raise-dead.md), [Raise Dead 02](2026-12-01-raise-dead-02-skill-choice.md), [Raise Dead 01](2026-12-01-raise-dead-01-lingering-bodies.md), [Clan skills 02](2026-12-01-clan-skills-02-cursed-and-fireball.md)
