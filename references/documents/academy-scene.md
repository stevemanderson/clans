# The Academy scene

A map of `src/scenes/AcademyScene.ts`, the one scene that runs the Academy and every Trial. It is long (about 1,600 lines), so read this first and then open only the method a task needs. Find a method with `grep -n "private <name>" src/scenes/AcademyScene.ts`, and read a range around it, not the whole file. Line numbers are left out here on purpose: they go stale with every slice.

## One frame, in order

`update(_time, delta)` runs these in order. The order matters, and most bugs added to this scene are an item put in the wrong place.

1. **Input and the gates.** `actions.update()` reads every device. Then each gate that freezes play returns early, and each calls `interruptSkills()` first so a charge never survives a freeze: the Trial select (`updateTrialSelect`), the countdown (`updateCountdown`), the results and failed screens (`updateResults`), and the pause menu, chest or shop (`updateMenu`, `updateChest`, `updateShop`). **Anything stepped below the gates freezes with play for free.**
2. **The Trial timer** ticks (only in a Trial), then `frameHits` is cleared.
3. **`movePlayers`:** per whelp, effects, the skill charge (`stepPlayerSkill`), movement, aim, a skill used on release (`useSkill`), the charge feedback (`showSkillCharge`), the weapon swing (`swing`) and the use action (`useFixture`).
4. **Everything that can hit a creature**, each pushing `{ creature, by }` onto `frameHits`: `pickUpLoot` (no hits), `stepProjectiles`, `stepFireballs`, `stepMinions`. `stepEnemyProjectiles` follows, and it hits whelps.
5. **`creditFrameHits`:** the first hitter in the frame's list gets the kill credit. A hit pushed after this point, or not pushed at all, gets none.
6. **`stepCreatures`:** effects on creatures (poison can set the killer here, after credit), then each creature targets, moves and attacks (`enemyStrike`, `hitWhelp`).
7. **`stepBodyTimes`,** then **`settleDefeats`:** the one place every defeat passes through (whelp down, creature defeated with XP, loot, a body and a respawn timer, a downed whelp's minions cleared, the respawn timers ticked).
8. **`respawnCreatures`** (not in a Trial), the creatures drawn, **`checkTrialEnd`** (may return), the ready check and **`openTrialSelect`** (may return), `updateHud`, `followWhelps`.

## Where things live

| Responsibility | Methods |
|---|---|
| Set up and tear down | `init`, `create` (resets every per-run list: `projectiles`, `fireballs`, `bodies`, `minions`), `addWhelp`, `freshCreatureStates`, `newPlayer` (a function below the class) |
| Pause menu, chest, shop | `updateMenu`, `openMenu`, `closeMenu`, `applySkillChoice`, `updateChest`, `openChest`, `closeChest`, `updateShop`, `openShop`, `closeShop`, `pageOpen` |
| Trial flow | `computeReady`, `openTrialSelect`, `updateTrialSelect`, `openCountdown`, `updateCountdown`, `startTrial`, `goals`, `checkTrialEnd`, `completeTrial`, `failTrial`, `showResults`, `updateResults`, `returnToAcademy` |
| Saving (Persistence 02) | `saveGroup` (at `returnToAcademy`, and on `pagehide` or a hidden tab while in the Academy), `showSaveNotice`. The session rides through scene data as `session` |
| Whelp's attack | `swing` (melee arc or `fireProjectile`), `stepProjectiles`, `clearProjectilesOf`, `hitCreature` (takes a hit source and the attacker), `react`, `applyHitEffects` |
| Skills | `stepPlayerSkill`, `showSkillCharge`, `interruptSkills`, `useSkill` (one branch per skill kind), `useSweep`, `throwFireball`, `stepFireballs`, `burst`, `strikeBolt`, `raiseDead`, `stepMinions`, `clearMinionsOf` |
| Creatures | `stepCreatures`, `enemyStrike`, `hitWhelp`, `stepEnemyProjectiles`, `respawnCreatures` |
| Defeats and what they leave | `settleDefeats`, `leaveBody`, `stepBodyTimes`, `dropLoot`, `pickUpLoot`, `respawnWhelp`, `freeTileNear` |
| Fixtures | `useFixture` (bed, chest, shop) |
| Camera and HUD | `followWhelps`, `updateHud`, `layout`, `layoutHud`, `fitCamera`, `drawMap` |

The rules themselves are not here: they are the pure functions in `src/state/`, which the scene calls. A change to a rule belongs there with a test, and the scene only wires it in.

## Rules to keep when adding to this scene

- **A new per-run list** (like `bodies` or `minions`) is declared beside `projectiles`, reset in `create`, and stepped below the gates.
- **A new source of damage to creatures** pushes to `frameHits` and runs before `creditFrameHits`, or its kills have no credit.
- **A new defeat or removal** goes through `settleDefeats` (or a clear function it calls), so XP, loot, bodies and timers are paid once.
- **A new map-space object** is added to the HUD camera's ignore list (`this.hudCamera.ignore(...)`) when it is made, or the HUD draws a copy on the strip.
- **A new skill kind** is a branch in `useSkill`, which fails to compile until it is handled, and a branch in `validateSkills` (`src/state/skill.ts`).
- **State outside the creature list:** the creature list is indexed by Trial goals, kill credit and respawn timers, so bodies, minions and projectiles never join it.
