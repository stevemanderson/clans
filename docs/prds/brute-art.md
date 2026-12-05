# PRD: Brute art

Status: draft. 2026-12-05

### Problem
The Brute, the boss of several Trials, is a 12 px purple rectangle (`color: 0xb04ad8` in `config/enemy-types.ts`). The designer has drawn a monster to be the Brute, in a file named `Monster_Drupal`: a 48 by 48 px, 4-frame walk.

### Goal
The Brute is drawn from that sheet, walks as it moves, and turns to face the way it goes, in the game, in its body after defeat and in the Bestiary. Other monsters keep their placeholders.

### Users & Roles
- **Player:** meets the real Brute in its Trials. **Designer:** adds art for the next monster by the same steps.

### Product Fit
The first monster art and the pattern for the rest, following the pixel rules in `references/documents/stack.md`: one pixel density, a bigger creature gets a bigger canvas, art anchored at the bottom centre, hitbox kept separate. It follows [Whelp art 01](completed/whelp-art-01-sheets.md) and [Whelp art 02](completed/whelp-art-02-walking.md) and reuses 02's frame-by-distance rule.

The game already has a separate monster called Drupal (a cyan placeholder that freezes whoever hits it). This art is the Brute's. The `drupal` type is not changed here and keeps its placeholder until it has its own art.

### User Journeys Affected
The Trials with a Brute (`brute-den`, `twin-brutes`, the winding-path Trial and `brute-gauntlet`) now show the real Brute. Nothing else changes.

### Scope
In scope: the sheet's files, loading, a per-type art field, drawing and walking the Brute, flipping it to face right, its body after defeat and its Bestiary portrait.
Out of scope: other monsters, attack and hurt animations, and changing the Brute's stats, pike or hitbox.

### Requirements
- **REQ-BR-1:** The source is committed as `art/monsters/brute.aseprite` (the designer's `Monster_Drupal`, renamed for the monster it now is) and its export as `public/art/monsters/brute.png` and `brute.json` (Aseprite JSON, array form), 4 frames of 48 by 48 at 100 ms, tag `walk`, with its two layers flattened (the shadow layer is half transparent) and the shadow kept.
- **REQ-BR-2:** An enemy type may name art: an optional field on `EnemyType` with the sheet key and the frame size. A type with no art keeps its placeholder exactly as now. The brute names its sheet. The sheet is checked at startup like the whelp's (missing file, wrong frame size or frame count fail with the file named); a type that names a missing sheet fails startup. The brute keeps its `color`, which other code still uses.
- **REQ-BR-3:** A creature of a type with art shows that sheet's frame, picked by the whelp's pure frame-by-distance rule (Whelp art 02, `walkFrame`) over the distance the creature has walked, with the monster's own step length in config. A creature that is not moving shows frame 0.
- **REQ-BR-4:** The drawing faces left, so a creature heading right is drawn flipped; heading left, or any other way, it is drawn as drawn. A creature that stops keeps its last facing. The flip is a horizontal flip of the sprite, not a second sheet.
- **REQ-BR-5:** The sprite's origin is its bottom centre, placed at the bottom centre of the creature's hitbox. `CREATURE_SIZE` (12 px), the creature's movement, contact and engage ranges, its pike's reach and the health bar's position rules do not change. The health bar sits above the drawn art, not above the hitbox. (Open Questions.)
- **REQ-BR-6:** A defeated Brute's lingering body and a raised Brute minion use the same art (frame 0, facing left), by the existing body and minion code, so no creature drawn from a type with art falls back to the placeholder.
- **REQ-BR-7:** In the Bestiary, a seen Brute's portrait is the real art (frame 0) scaled by a whole number to fit the cell, with no smoothing; an unseen one is still `???`. Other types keep their coloured portrait. `portraitFor` stays the single place that decides.
- **REQ-BR-8:** The effect glow and the hit flash still show on a Brute, sized to the hitbox plus the glow margin as for the whelp (slice 01 REQ-WA-8).
- **REQ-BR-9:** `references/documents/stack.md` records where monster sheets live, the naming (`art/monsters/<type>.aseprite`, exported to `public/art/monsters/<type>.png/json`) and that a drawing faces left and is flipped to face right.

### Edge Cases & Constraints
- The Brute is 48 px tall over a 12 px hitbox: the whelp's weapon reach and contact are measured from the hitboxes, so a swing can look short. Expected for the first slice; tune the pike and hitbox later.
- A tall Brute overlapping walls and the whelp is accepted, as for the whelp (slice 01).
- The drawing's own shadow is part of the art: the game adds none.
- A Trial with no Brute loads the same assets once and shows nothing different.
- Heavy work only once: the creature's texture is made once per sheet frame; flip and frame never allocate.

### Acceptance Criteria Per Requirement
- REQ-BR-1: the files exist at the named paths; a test reads the JSON and checks 48 by 48 and 4 frames.
- REQ-BR-2: a test of the validation function: the shipped sheet passes; a type naming a missing sheet and a wrong frame size fail naming the type and file; the test that keeps creature code from naming one monster still passes (`tests/monsters.test.ts`).
- REQ-BR-3: the shared `walkFrame` test covers the creature's step length; manual check that a roaming Brute animates and a standing one shows frame 0.
- REQ-BR-4: a test of the pure facing rule (heading right flips, left does not, no move keeps the last); manual check.
- REQ-BR-5: manual check that contact, engage and reach distances are unchanged and the feet sit on the hitbox bottom.
- REQ-BR-6: manual check: defeat a Brute and raise one as a minion.
- REQ-BR-7: manual check of the Bestiary before and after seeing a Brute; `tests/bestiary-grid.test.ts` still passes.
- REQ-BR-8: manual check with a poisoned and a frozen Brute.
- REQ-BR-9: the stack note exists.

### Open Questions
- The designer's file is named Drupal. Is the Brute the intended use, and does the cyan Drupal monster stay a placeholder? Assumed yes to both.
- The art is one pose, facing left and slightly down, so up and down movement use it too. Will other directions be drawn?
- Where should the health bar sit: above the art (assumed, so the player can see it) or above the 12 px hitbox (where it is now, in the middle of the body)?
- The Brute has a 12 px hitbox under a 48 px body. Should a boss-size hitbox come with the art, or later with the tuning pass?

### Where to start
- `src/config/enemy-types.ts:38` the brute entry; add the optional art field to the `EnemyType` interface at the top and set it for the brute only.
- `src/entities/Creature.ts:48` makes the sprite from `creatureTextureKey` (`:123`); `ensureSpriteTexture` (`:128`) is the placeholder. Add the sheet path beside it, with the bar position at the top of the art. Find where the creature's position is stepped to take its walked distance and facing.
- `src/entities/Body.ts:21` and `src/entities/Minion.ts` call `creatureTextureKey` for the lingering body and the minion; they should show frame 0 for a type with art.
- `src/state/portrait.ts:35` `portraitFor`, the one place the Bestiary decides a portrait (see the learnings entry "Bestiary grid"); `src/entities/BestiaryPage.ts` draws it.
- The frame rule is from Whelp art 02 (`src/state/whelpWalk.ts`); the sheet checks follow Whelp art 01's. Tests: `tests/creature.test.ts` and `tests/monsters.test.ts` for the patterns.
