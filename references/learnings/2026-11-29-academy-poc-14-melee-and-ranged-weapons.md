# Academy POC 14: melee and ranged weapons — 2026-11-29
**What was built:** The whelp has two weapons. The claw is a melee swing that hits the nearest living creature within its reach and inside the aim cone, as the attack did before. Spit is a ranged weapon: each attack fires one projectile along the aim, which flies at its speed up to its reach and is removed on the first creature it touches, on a wall, at the map edge, or at the end of its reach. The weapon is chosen on the Stats tab's Weapon row, which confirms through claw and spit. Both weapons are there from the start. Damage is the Attack stat plus the weapon's modifier, which is 0 for both until playtesting.

**Key decisions:**
- One weapon table in `src/config/weapons.ts`: name, kind, reach, cooldown, damage modifier, and projectile speed for ranged weapons. The claw's reach and cooldown moved here from `src/config/combat.ts`, so the table is the only place they live.
- `validateWeapons` runs at startup and throws on an unknown kind, a duplicate id, a zero reach, a negative cooldown, a missing modifier, a ranged weapon with no projectile speed, or a starting weapon missing from the table. An unknown kind fails before any play.
- The chosen weapon is an id on `WhelpStats`, not a separate object. The Stats tab already receives the opener's stats, so the Weapon row needed no new plumbing.
- The cooldown lives on the whelp's attack state, shared by both weapons. Changing weapon clears no cooldown, which is what the PRD asked for.
- `stepAttack` now reports only whether a swing happened. The scene decides what a swing does from the weapon kind: a melee hit uses `nearestInAim` with the weapon's reach, and a ranged swing launches a projectile. Melee damage is computed where the target is chosen.
- Projectile rules are pure, in `src/state/projectile.ts`. Each frame the path is walked in 1 px steps, and the first thing touched decides the outcome: an obstacle tile removes the projectile; a living creature within its half-size plus the projectile radius takes the hit. Defeated creatures are skipped, so projectiles pass them.
- Projectiles step after the menu gate in `update`, so they freeze while the pause menu is open. Respawn clears them.
- A projectile records the whelp that fired it, so a kill credits that whelp, the same as a melee kill.

**Patterns introduced:**
- A weapon is one entry in a table, and behaviour is chosen by `kind`. A third weapon of an existing kind is a config entry.
- The melee and ranged branches share one attack timer; only the effect differs.

**Files changed:**
- `src/config/weapons.ts` (new), `src/config/combat.ts`: weapon table; claw reach and cooldown removed from combat config.
- `src/state/weapons.ts` (new), `src/state/projectile.ts` (new): validation, lookup, damage, cycle; projectile flight and touch rules.
- `src/state/combat.ts`, `src/state/aim.ts`: `stepAttack` returns a swing and takes the cooldown; `isInAttackRange` and `nearestInAim` take the reach.
- `src/state/whelpStats.ts`: `weapon` field.
- `src/entities/Projectile.ts` (new), `src/entities/SwingArc.ts`, `src/entities/StatsPage.ts`: projectile dot; arc at the weapon's reach; Weapon row.
- `src/scenes/AcademyScene.ts`: validation, swing by kind, projectile step and clear on respawn, kill credit.
- `tests/weapons.test.ts` and `tests/projectile.test.ts` (new); `tests/combat.test.ts`, `tests/stats.test.ts`, `tests/aim.test.ts` updated for the new signatures; `package.json` runs the two new suites.

**Verified:**
- `npm test`: all suites pass, including the REQ-44 table and startup checks, REQ-46 flight, reach end, creature and wall stops, defeated pass-through and edge removal, REQ-48 cooldown carry-over and per-weapon cooldown.
- `npm run typecheck` and `npm run build` pass.
- QA (`qa-engineer`, against REQ-44 to REQ-48): no defect found; the gaps listed under Open were closed with tests for the cooldown carry-over, the spit cooldown and the exact reach frame count.
- Code review (`/code-review medium --fix`): kill credit now goes only to a hit that lands on a living creature, and `nextWeaponId` throws on an unknown id. Both were applied.

**Open and not verified:**
- The Stats tab on screen: the Weapon row text, the cursor, and the claw/spit change on confirm and back. Not checked in the browser.
- The pause freeze of projectiles, and no projectile left after a respawn, are both by construction; neither is checked in the browser.
- The scene's melee and projectile wiring (`AcademyScene.swing`, `fireProjectile`, `stepProjectiles`) and `StatsPage.confirm` have no automated test. They run in Phaser and are not reached by `npm test`.
- Feel is untested: spit speed, the claw arc at 24 px, the 0.5 s and 0.8 s cooldowns, and the 96 px spit reach are placeholders.
- The swing arc is still 40 degrees against the 45-degree aim cone (see the PRD 13 entry).
- The PRD status still reads "draft".

**Links:** PRD `docs/prds/academy-poc-14-melee-and-ranged-weapons.md`; previous entry `2026-11-29-academy-poc-13-aim-mouse-and-stick.md`; stack reference `references/documents/stack.md`.
