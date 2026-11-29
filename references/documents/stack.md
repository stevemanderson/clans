# Stack

Browser-first POC. Top-down, pixel-art RPG with same-screen multiplayer.

## Runtime and tooling

- **Game engine:** Phaser 3 (`phaser` 3.80.1), 2D, WebGL with Canvas fallback.
- **Language:** TypeScript 5.4.5, `strict` mode.
- **Build and dev server:** Vite 5.4.11.
- **Node:** 20 or later (developed on 24).

Versions are pinned exactly in `package.json`. Bump them deliberately, not by accident.

## Commands

- `npm install`: install dependencies.
- `npm run dev`: dev server with hot reload.
- `npm run typecheck`: `tsc --noEmit`.
- `npm run build`: typecheck, then production build into `dist/`.
- `npm run preview`: serve the production build.
- `npm test`: bundles and runs `tests/obstacles.test.ts` under Node (pure state only, no Phaser). esbuild comes from Vite; there is no separate test runner yet.

## Layout

- `index.html`: host page with a `#game` container.
- `src/main.ts`: Phaser game config (pixel art on, resize-to-parent scaling) and scene list.
- `src/scenes/`: one file per Phaser scene.
- `src/config/`: shared constants with no Phaser import, such as the Academy map size (`map.ts`), the whelp's spawn and stats (`whelp.ts`) and the obstacle layout (`training-ground.ts`).
- `src/state/`: game state with no Phaser import, such as the whelp's stats (`whelpStats.ts`).
- `src/entities/`: Phaser objects that show game state, such as the whelp (`Whelp.ts`) and the obstacles (`Obstacles.ts`).
- `tests/`: checks for the pure state rules, run by `npm test`.

## Decisions to keep

- Pixel art is on (`pixelArt: true`), so sprites are never blurred.
- Scaling uses `RESIZE` with centring, so the canvas fills the viewport and works on phones.
- Map zoom starts at a whole number when the map fits the window at 1x or larger; below that it scales down and may soften (`src/scenes/AcademyScene.ts`). The shared camera zooms out from that base as whelps spread, down to `CAMERA_MIN_ZOOM` (`src/config/camera.ts`). Those zoomed-out steps are fractional, so they may soften; the whole-number rule applies only to the base zoom (same-screen-multiplayer-02).
- Screen-fixed UI (the HUD strips) uses its own camera at zoom 1, not a scroll-factor-0 container, because a container still zooms with the map camera. The map camera covers only the area above the strip. Map-space objects must be added to the HUD camera's ignore list (`src/scenes/AcademyScene.ts`). Each joined whelp has one strip in an equal slot of the band (`src/state/hud.ts`, `hudSlots`).
- Movement collision is a `Blocked` predicate passed into the pure movement rules, so the rules stay testable without Phaser. Movement goes one axis at a time in 1 px pieces, so the whelp slides along an obstacle (`src/state/movement.ts`).
- Aim and attack input: the mouse and the right stick are read only in `src/input/InputActions.ts`, which returns directions and never a pointer or stick position. The aim rules are pure (`src/state/aim.ts`).
- The game does not depend on its renderer for logic. Keep the input layer separate from game state so a later port (for example, Switch) only replaces the shell.
- Mobile packaging, if needed, will wrap the browser build (Capacitor). It is not part of the POC.

## Open

- Save format and persistence: not decided.
- Asset pipeline and sprite-sheet conventions: not decided.
