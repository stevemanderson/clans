# Academy POC 12: bestiary — 2026-11-29
**What was built:** Enemy stats live in one table, `src/config/enemy-types.ts`. Each creature spawn names its type, and the creature takes its HP, contact damage and speeds from that type. The pause menu has a read-only Bestiary tab, after Inventory and Stats, that lists each type's name, Max HP, contact damage and speed (roam and chase).

**Key decisions:**
- The type table is an array with a string `id`. Spawns refer to the id, and the Bestiary lists the array in order. Adding a type is one entry.
- The unknown-type check runs in `validateCreatureSpawns` at startup, and a duplicate id fails in `validateEnemyTypes`. Both throw with the name in the message, as the obstacle and spawn checks already do.
- `CreatureState` holds a reference to its `EnemyType`. Stepping reads `type.roamSpeed` and `type.chaseSpeed`, and the scene reads `type.contactDamage`, so no creature code reads a global stat constant.
- The Bestiary text is built by a pure function, `bestiaryLines()`, so the format is checked under `npm test`. The page only draws it.

**Patterns introduced:**
- `src/config/enemy-types.ts`: the `EnemyType` interface and the table. No Phaser import.
- `src/state/enemy-types.ts`: `findEnemyType`, `validateEnemyTypes`, `bestiaryLines`.
- `src/entities/BestiaryPage.ts`: a `MenuPage` with no input. Up, down, confirm and cancel are no-ops. It is registered in `src/config/menu-tabs.ts` with one entry, as PRD 10 requires.

**Files changed:**
- `src/config/enemy-types.ts` (new), `src/state/enemy-types.ts` (new), `src/entities/BestiaryPage.ts` (new), `tests/bestiary.test.ts` (new).
- `src/config/creature.ts`: spawns gain `type`; the roam, engage, contact damage and max HP constants moved to the table.
- `src/state/creature.ts`: `CreatureState.type`; `createCreatureState` takes the type; speed and HP come from it.
- `src/entities/Creature.ts`: the HP bar reads the type's max HP.
- `src/scenes/AcademyScene.ts`: runs the type checks, and creates creatures with their type.
- `src/config/menu-tabs.ts`: adds the Bestiary tab.
- `tests/creature.test.ts`, `tests/combat.test.ts`, `tests/stats.test.ts`: use the blob entry from the table.
- `package.json`: the `test` script runs `tests/bestiary.test.ts`.

**Verified:**
- `npm test`: all suites pass, including the bestiary checks (table values, unknown and duplicate types, creature HP and roam and chase speed, Bestiary lines).
- `npm run typecheck` and `npm run build` pass.
- Code review (`/code-review medium --fix`): two nits fixed (duplicate-id check, speed test); one skipped (spawn type is a plain string, caught at startup).

**Open and not verified:**
- The Bestiary tab in the browser: that it appears after Stats, that the tab row fits with three tabs on a phone-width screen, and that confirm changes nothing. The menu imports Phaser, so `npm test` cannot reach it.
- Whether unseen types should show as "???" (PRD 12 open question). Not needed while the blob is the only type.

**Links:** PRD `docs/prds/academy-poc-12-bestiary-menu.md`; previous entry `2026-11-29-academy-poc-05-training-ground-obstacles.md`; stack reference `references/documents/stack.md`.
