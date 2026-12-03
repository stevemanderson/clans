# Monster abilities 02: The eight monsters — 2026-12-02
**What was built:** Drupal, Chack, Gaul, Floss, Crackle, Vazeen, Dexin and Tolpead are enemy types with placeholder stats and colours. Five carry a reactive ability from slice 01, and each stands in at least one existing Trial.

**Key decisions:**
- Pure data. No creature code names a monster, and a test reads the scene and creature files to keep it so. All eight are unarmed and use contact damage.
- They replace some blobs in Twin brutes, Winding path and Brute's gauntlet, so every spawn count, goal and reward stays the same. The blob-named Trials and the training ground are untouched.
- Abilities follow the PRD's guesses from the drawings: Drupal Prismatic (freeze), Chack and Vazeen Counteract, Crackle and Tolpead Recoil, the rest none. The designer's answers to the PRD's open questions will change them.
- Colours came from a farthest-point search over the whelp, effect, clan and creature colours, then a test holds each to 60 apart, the bar the clan colour tests use. They are loud on purpose, since they are placeholders until the art PRD.
- The default blob colour is a literal in the colour test, since `entities/Creature.ts` does not export it and imports Phaser.

**Patterns introduced:**
- An `of(type, col, row)` spawn helper in `config/trials.ts`, for a map that mixes types.
- `tests/monsters.test.ts`: a new type's colours, abilities and Trial placement are checked by reading the tables.

**Files changed:** `src/config/enemy-types.ts` (eight entries), `src/config/trials.ts` (three maps), `tests/monsters.test.ts` (new), `tests/bestiary.test.ts` (table count 10).

**Links:** [PRD](../../docs/prds/completed/monster-abilities-02-monsters.md); builds on [Monster abilities 01](2026-12-02-monster-abilities-01-reactive-abilities.md).
