# Academy POC 02: player and placeholder whelp — 2026-11-29
**What was built:** One whelp appears on the Academy map at a spawn tile (column 20, row 15, the map centre), drawn as a 12×12 placeholder pixel sprite above the grass. Its stats (max HP 10, HP 10, level 1, XP 0) are held in a plain state object.

**Key decisions:**
- Constants live in `src/config/whelp.ts`: stage label `WHELP_LABEL`, spawn tile, and starting stats. None import Phaser.
- Stats are game state, not sprite state. `src/state/whelpStats.ts` has no Phaser import, so the HUD (PRD 04) and combat (PRD 07+) can read and change them without touching rendering.
- `src/entities/Whelp.ts` owns the entity: `label`, `stats` and the `sprite`. The scene holds one `whelp` and later PRDs read `scene.whelp.stats`.
- The sprite is generated as a texture at runtime from `Graphics` calls, so there is no image asset to manage. Changing the look means changing one drawing in `Whelp.ts`.
- The whelp sits at depth 10, above the ground at depth 0. Placement uses whole-pixel tile centres, so the sprite stays crisp.
- An out-of-bounds spawn throws when the scene is created. The PRD asked for a build error, but TypeScript can't check a numeric value at build time. This fails loudly at startup rather than silently.

**Patterns introduced:**
- `src/state/` holds pure game state, separate from `src/entities/` (Phaser objects that show that state).
- Runtime-generated textures are guarded by `textures.exists`, so a scene restart doesn't create them twice.

**Files changed:**
- `src/config/whelp.ts` (new): label, spawn tile, starting stats.
- `src/state/whelpStats.ts` (new): `WhelpStats` interface and `createWhelpStats()`.
- `src/entities/Whelp.ts` (new): the whelp entity, placeholder sprite and bounds check.
- `src/scenes/AcademyScene.ts`: creates the whelp after the map is drawn.
- `references/documents/stack.md`: layout section lists `src/entities/` and `src/state/`.

**Verified:**
- `npm run typecheck` and `npm run build` pass.
- Headless Chromium on the production build at 1280×800: the whelp is visible at the map centre, in front of the grid. The console shows no errors, only Phaser's banner and a software-WebGL notice.

**Open and not verified:**
- No automated test framework exists in the project yet, so the stats and bounds check are checked by reading the code, not by tests.
- The stage label is stored on the entity but not drawn anywhere. The HUD (PRD 04) is where it will show.
- HP and spawn position are placeholders for playtesting.

**Links:** PRD `docs/prds/academy-poc-02-player-placeholder-sprite.md`; previous entry `2026-11-29-academy-poc-01-boot-blank-map.md`; stack reference `references/documents/stack.md`.
