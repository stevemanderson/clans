# Drupal art — 2026-12-05
**What was built:** The Drupal is drawn from the designer's monster sheet (a 48 by 48 px, four-frame walk, `Monster_Drupal`, committed as `drupal`): it walks by distance, is flipped to face right, and shows in its lingering body, as a raised minion and in the Bestiary. Every other monster keeps its placeholder.

**Key decisions:**
- Art is data on the type: an optional `art: { sheet, size, walkFramePx }` on `EnemyType`. Creature code names no monster, so `tests/monsters.test.ts` still passes; a type with no `art` is the placeholder untouched. `validateEnemyArt` checks the field at startup and the loader checks the files.
- The monster sheets share the whelp's frame store and checks: `loadFrames` (`src/art/loadSheet.ts`) was split out of the whelp loader, `sheetProblem` takes a directory, and a monster's frames are stored by its sheet name (which the whelp's `welp-walk-down` stems never equal).
- `Creature.show()` works out the step itself from the position it was last drawn at (`creatureStep`, ignoring a jump over a tile as a respawn), so the creature state and the scene's update needed no change. The frame is the whelp's `walkFrame` over the distance walked with the type's own step; a creature that did not move shows frame 0.
- The drawing faces left, so `flippedFor` flips it when the step is to the right and keeps the last flip for a vertical or no step: one sheet, no mirrored copy.
- The sprite is centred on the creature's position, so the hitbox is at the centre of the drawing (a first version stood the art on the hitbox's bottom with `FEET_OFFSET`, and Steve asked for the centre); `CREATURE_SIZE`, contact and engage ranges are unchanged, and the glow stays hitbox-sized. The health bar is placed above the art (a creature and a minion), so the player can see it.
- A body and a minion take frame 0 facing left: `creatureTextureKey` now takes the type, not its colour. A body is flattened on its feet, half the art's size below the centre. The previewer draws a monster's hitbox guide at the centre.
- `portraitFor` stays the one place the Bestiary portrait is decided. For a type with art it fits frame 0 to the cell with `frameRects` (the commonest colour of the pixels each target covers) and caches the result, because the page asks every time it draws; unseen is the same shape in the silhouette colour. With a sheet not loaded it falls back to the placeholder portrait, so the older tests need no sheet.
- The art was first wired to the Brute (the request said "make this Drupal the Brute") and then corrected to the Drupal it is. The Brute stays a placeholder.

**Patterns introduced:**
- `EnemyArt` and `type.art`; `requiredMonsterSheets`, `monsterFrame`, `monsterSheetProblem` in `src/state/monster-sheets.ts`; `creatureStep`, `flippedFor` and `monsterSpriteKey` in `src/state/creatureWalk.ts`.
- `src/art/loadSheet.ts` (`loadFrames`) shared by the whelp and monster loaders; `loadMonsterSheets(base)`.
- `tests/whelp-sheets-fixture.ts` also loads the shipped monster sheets (`loadShippedMonsterSheets`).

**Files changed:** `src/config/enemy-types.ts`, `src/state/enemy-types.ts`, `src/entities/Creature.ts`, `Body.ts` and `Minion.ts`, `src/state/portrait.ts`, `src/state/whelp-sheets.ts`, `src/art/loadWhelpSheets.ts`, `src/main.ts` and `src/preview/main.ts`; new `src/art/loadSheet.ts`, `src/art/loadMonsterSheets.ts`, `src/state/monster-sheets.ts`, `src/state/creatureWalk.ts`, `tests/drupal-art.test.ts`; the sheet in `public/art/monsters/` (written by a script in Aseprite's JSON array format, as the whelp's were); `references/documents/stack.md`.

**Checked live (follow-up):** in the Brute's den with a Drupal beside the start, it was seen walking left through all four poses, then chasing right drawn flipped and staying flipped when it stopped. Its step was set to 4 px a frame so it steps every 100 ms when chasing (40 px/s) and every 200 ms when roaming (20 px/s), the frame time the sheet was drawn with. A creature is not redrawn while the pause menu is open, so it stays on whatever frame it had.

**Links:** PRD `docs/prds/completed/drupal-art.md`; the whelp's sheets and walk `2026-12-05-whelp-art-01-sheets.md` and `2026-12-05-whelp-art-02-walking.md`; the Bestiary portrait `2026-12-05-bestiary-grid.md`.
