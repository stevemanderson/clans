# Clan skills 03: Shadow Lightning — 2026-12-01

**What was built:** Shadow's skill, Lightning: charge for 2 seconds, steer, and release to strike at once along the aim. The bolt runs up to 8 tiles, or to the first wall. Every living creature on the line, within half a tile either side, takes 1.5 times the whelp's Attack total, rounded down, and has the lightning effect applied, so it stalls. The cooldown is 5 s. A jagged yellow line shows the bolt for a moment. This finishes the Clan skills series: Drone, Cursed and Shadow each have a skill on the SKILL control.

**Key decisions:**
- **A third skill kind, `bolt`, with its effect in the skill.** The effect is a `LightningDef` built with `lightning(1)` and checked by `validateSkills` (it must be a lightning effect, and its strength goes through `validateEffect`, so an error names the skill).
- **The bolt's end and its targets are two pure functions.** `boltEnd` walks the path in 1 px steps with the projectile's wall test and returns the last free point, or the origin when the whelp is already in a blocked tile. `boltTargets` takes the points along the line and within half the width of it. There is no round cap, so a creature just behind the wall the bolt stopped at is not hit, and a bolt with no length hits nothing.
- **The effect goes through `applyHitEffects`.** Armoured enemies' resistances count and a defeated creature credits the whelp as for any hit. The bolt rolls no weapon effect and no clan effect, so Shadow's poison attribute does not fire on a bolt.
- **Shadow keeps its poison attribute.** The skill is added beside it. Balance is for play to judge.

**Patterns introduced:**
- `BoltSkill` and the Lightning entry in `src/config/skills.ts`; `boltEnd` and `boltTargets` in `src/state/skill.ts`.
- `playBolt` in `src/entities/BoltLine.ts`, and `strikeBolt` in `AcademyScene`.

**Files changed:**
- `src/config/skills.ts`, `src/config/clans.ts`, `src/state/skill.ts`
- `src/scenes/AcademyScene.ts`, `src/entities/BoltLine.ts` (new)
- `tests/skill.test.ts` (kind, numbers, end point, targets)

**Links:** [PRD Clan skills 03](../../docs/prds/completed/clan-skills-03-shadow-lightning.md), [Clan skills series](../../docs/prds/completed/clan-skills.md), [Clan skills 02](2026-12-01-clan-skills-02-cursed-and-fireball.md), [Status effects 01](2026-12-01-status-effects-01-weapon-effects.md)
