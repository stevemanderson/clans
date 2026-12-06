# PRD: Brute art

Status: completed. 2026-12-06
### Problem
The Brute, the boss of several Trials, is a 12 px purple rectangle (`color: 0xb04ad8` in `config/enemy-types.ts`). It is the only boss with no art, and it is the one the player fights most. [Drupal art](drupal-art.md) built the pattern for a monster with real art, and left the Brute a placeholder.

### Goal
The Brute is drawn from a 64 px, 4-frame walk sheet, walks as it moves and turns to face the way it goes, in the game, in its body after defeat and in the Bestiary, with a hitbox that fits its body. No stat, weapon or ability changes.

### Users & Roles
- **Player:** meets the Brute in its Trials. **Designer:** replaces the stand-in drawing with their own by overwriting two files.

### Requirements
- **REQ-BA-1:** The Brute's source is `art/monsters/brute.aseprite` and its export is `public/art/monsters/brute.png` and `brute.json`: four frames of 64 by 64 px in a strip, tagged `walk`, 100 ms a frame, the drawing facing left, in the same form as the Drupal's.
- **REQ-BA-2:** The Brute's enemy type names it: `art: { sheet: "brute", size: 64, walkFramePx: 4 }`. The existing art check covers it, and the sheet is loaded at start-up with the Drupal's.
- **REQ-BA-3:** The Brute walks and flips by the rules of [Drupal art](drupal-art.md) (REQ-DR-3, REQ-DR-4), and is centred on its position with the health bar above the art (REQ-DR-5, REQ-DR-6). Its body after defeat and its Bestiary portrait are drawn from the art (REQ-DR-7).
- **REQ-BA-4:** The Brute's hitbox is 24 px (`hitboxPx`, [Drupal art](drupal-art.md) REQ-DR-5). Its HP, damage, pike, armour, speeds and colour do not change.
- **REQ-BA-5:** The shipped drawing is a stand-in made for the game, in purple like the placeholder, with a pike, horns and tusks. The designer's own drawing replaces it by overwriting `brute.aseprite` and the two exports, with no code change if it is 64 px square with four frames.

### Edge Cases
- The Brute wields a pike and the drawing shows one, but the drawing is only a picture: the pike's reach, damage and effect are the weapon's.
- A 24 px body cannot enter a one-tile gap (REQ-BA-4). The Trials' maps keep their one-tile gaps; a Brute spawned behind one would not be able to leave it.
- Facing right flips the whole drawing, so the pike points right.

### Acceptance Criteria
- REQ-BA-1: the files exist and the sheet check passes. `tests/brute-art.test.ts`.
- REQ-BA-2: the type's art field validates, and the sheet is required once with the Drupal's.
- REQ-BA-3: manual check in the Brute's den: the Brute walks, faces right and left, and its bar is above the art.
- REQ-BA-4: its hitbox is 24 px and every stat is unchanged. `tests/brute-art.test.ts`.
- REQ-BA-5: the sheet loads whatever its pixels, so a redrawn file works.

### Open Questions
- The drawing is a stand-in. The designer's own Brute replaces it when it is ready.
- Settled: the Brute's hitbox is the Drupal's 24 px, not its 64 px art. A tuning pass can raise it, once a Trial has been played with it.
