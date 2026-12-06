# PRD: Drupal art

Status: completed. 2026-12-05
### Problem
The Drupal, a common enemy that freezes whoever hits it, is a 12 px cyan rectangle (`color: 0x00f0f0` in `config/enemy-types.ts`). The designer has drawn it: a file named `Monster_Drupal`, a 48 by 48 px, 4-frame walk. (The request first said to make it the Brute, and it was wired to the Brute before this was corrected; this PRD is for the Drupal.)

### Goal
The Drupal is drawn from that sheet, walks as it moves, and turns to face the way it goes, in the game, in its body after defeat and in the Bestiary. Other monsters keep their placeholders.

### Users & Roles
- **Player:** meets the real Drupal in its Trials. **Designer:** adds art for the next monster by the same steps.

### Product Fit
The first monster art and the pattern for the rest, following the pixel rules in `references/documents/stack.md`: one pixel density, a bigger creature gets a bigger canvas, art anchored at the bottom centre for a whelp, hitbox kept separate. A monster's hitbox is at the centre of its drawing (REQ-DR-5). It follows [Whelp art 01](whelp-art-01-sheets.md) and [Whelp art 02](whelp-art-02-walking.md) and reuses 02's frame-by-distance rule.

The Brute, the boss of several Trials, kept its purple placeholder in this slice; it is drawn in [Brute art](brute-art.md). This art changes nothing about the Drupal's stats or its freeze ability.

### User Journeys Affected
The Trial with a Drupal (`twin-drupals`) now shows the real Drupal. Nothing else changes.

### Scope
In scope: the sheet's files, loading, a per-type art field, drawing and walking the Drupal, flipping it to face right, its body after defeat and its Bestiary portrait.
Out of scope: other monsters, attack and hurt animations, and changing the Drupal's stats, its freeze ability or its hitbox.

### Requirements
- **REQ-DR-1:** The source is committed as `art/monsters/drupal.aseprite` (the designer's `Monster_Drupal`) and its export as `public/art/monsters/drupal.png` and `drupal.json` (Aseprite JSON, array form), 4 frames of 48 by 48 at 100 ms, tag `walk`, with its two layers flattened (the shadow layer is half transparent) and the shadow kept.
- **REQ-DR-2:** An enemy type may name art: an optional field on `EnemyType` with the sheet key and the frame size. A type with no art keeps its placeholder exactly as now. The drupal names its sheet. The sheet is checked at startup like the whelp's (missing file, wrong frame size or frame count fail with the file named); a type that names a missing sheet fails startup. The drupal keeps its `color`, which other code still uses.
- **REQ-DR-3:** A creature of a type with art shows that sheet's frame, picked by the whelp's pure frame-by-distance rule (Whelp art 02, `walkFrame`) over the distance the creature has walked, with the monster's own step length in config. A creature that is not moving shows frame 0.
- **REQ-DR-4:** The drawing faces left, so a creature heading right is drawn flipped; heading left, or any other way, it is drawn as drawn. A creature that stops keeps its last facing. The flip is a horizontal flip of the sprite, not a second sheet.
- **REQ-DR-5:** The sprite is centred on the creature's position, so the creature's hitbox is at the centre of its drawing (the first build stood the art on the hitbox's bottom; the designer asked for the centre). The Drupal's hitbox is 24 px, about the width of its body (`hitboxPx` on its type, left out for a type that keeps the default `CREATURE_SIZE`, 12 px): walls and the map edge stop it at that size, it touches a whelp when the two boxes overlap, a whelp's shot touches it at that size, and its glow and health bar match it. The engage range, speeds and the whelp's reach (all measured centre to centre) do not change. The health bar sits above the drawn art, not above the hitbox. (Open Questions.)
- **REQ-DR-6:** A defeated Drupal's lingering body and a raised Drupal minion use the same art (frame 0, facing left), by the existing body and minion code, so no creature drawn from a type with art falls back to the placeholder.
- **REQ-DR-7:** In the Bestiary, a seen Drupal's portrait is the real art (frame 0) fitted to the cell, with no smoothing (each target pixel takes the commonest colour of the art pixels it covers, as the whelp's previews do, because a cell is smaller than the 48 px art); an unseen one is the same shape in the silhouette colour, with its `?`. Other types keep their coloured portrait. `portraitFor` stays the single place that decides.
- **REQ-DR-8:** The effect glow and the hit flash still show on a Drupal, sized to the hitbox plus the glow margin as for the whelp (slice 01 REQ-WA-8).
- **REQ-DR-9:** `references/documents/stack.md` records where monster sheets live, the naming (`art/monsters/<type>.aseprite`, exported to `public/art/monsters/<type>.png/json`) and that a drawing faces left and is flipped to face right.

### Edge Cases & Constraints
- The Drupal is 48 px tall over a 12 px hitbox: the whelp's weapon reach and contact are measured from the hitboxes, so a swing can look short. Expected for the first slice; the hitbox was later raised to 24 px (REQ-DR-5).
- A tall Drupal overlapping walls and the whelp is accepted, as for the whelp (slice 01).
- The drawing's own shadow is part of the art: the game adds none.
- A Trial with no Drupal loads the same assets once and shows nothing different.
- Heavy work only once: the creature's texture is made once per sheet frame; flip and frame never allocate.

### Acceptance Criteria Per Requirement
- REQ-DR-1: the files exist at the named paths; a test reads the JSON and checks 48 by 48 and 4 frames.
- REQ-DR-2: a test of the validation function: the shipped sheet passes; a type naming a missing sheet and a wrong frame size fail naming the type and file; the test that keeps creature code from naming one monster still passes (`tests/monsters.test.ts`).
- REQ-DR-3: the shared `walkFrame` test covers the creature's step length; manual check that a roaming Drupal animates and a standing one shows frame 0.
- REQ-DR-4: a test of the pure facing rule (heading right flips, left does not, no move keeps the last); manual check.
- REQ-DR-5: manual check that the hitbox is at the centre of the drawing, is 24 px, stops at walls at that size and touches a whelp at 18 px centre to centre. `tests/drupal-hitbox.test.ts`.
- REQ-DR-6: manual check: defeat a Drupal and raise one as a minion.
- REQ-DR-7: manual check of the Bestiary before and after seeing a Drupal; `tests/bestiary-grid.test.ts` still passes.
- REQ-DR-8: manual check with a poisoned and a frozen Drupal.
- REQ-DR-9: the stack note exists.

### Open Questions
- Settled: the art is the Drupal's. (First wired to the Brute from the request's wording, then corrected.) The Brute stayed a placeholder in this slice (see [Brute art](brute-art.md)).
- The art is one pose, facing left and slightly down, so up and down movement use it too. Will other directions be drawn?
- Where should the health bar sit: above the art (assumed, so the player can see it) or above the 12 px hitbox (where it is now, in the middle of the body)?
- The Drupal had a 12 px hitbox under a 48 px body. Settled: 24 px, set per type (REQ-DR-5). A 24 px body cannot enter a one-tile gap.

### Where to start
- `src/config/enemy-types.ts` the drupal entry; add the optional art field to the `EnemyType` interface at the top and set it for the drupal only.
- `src/entities/Creature.ts:48` makes the sprite from `creatureTextureKey` (`:123`); `ensureSpriteTexture` (`:128`) is the placeholder. Add the sheet path beside it, with the bar position at the top of the art. Find where the creature's position is stepped to take its walked distance and facing.
- `src/entities/Body.ts:21` and `src/entities/Minion.ts` call `creatureTextureKey` for the lingering body and the minion; they should show frame 0 for a type with art.
- `src/state/portrait.ts:35` `portraitFor`, the one place the Bestiary decides a portrait (see the learnings entry "Bestiary grid"); `src/entities/BestiaryPage.ts` draws it.
- The frame rule is from Whelp art 02 (`src/state/whelpWalk.ts`); the sheet checks follow Whelp art 01's. Tests: `tests/creature.test.ts` and `tests/monsters.test.ts` for the patterns.
