# Documents — Clans

Technical and domain reference for the project. Open the file a task needs.

- [Stack](stack.md) — Phaser 3, TypeScript and Vite: versions, commands (build, test), release to the cluster, layout and the decisions to keep · phaser, typescript, vite, build, test
- [Visual and HUD references](visual-references.md) — layout patterns from two reference games for the HUD and top status area, and the shared theme: pixel font, palette and panels · hud, style, reference, theme, font, panel
- [Controls](controls.md) — every action's keyboard, mouse, touch and gamepad bindings, generated from `src/config/input.ts` by `npm run controls:doc` · controls, input, keyboard, gamepad, touch, bindings, reference
- [The Academy scene](academy-scene.md) — a map of `src/scenes/AcademyScene.ts`: one frame in order, which method owns what, and the rules to keep when adding to it · scene, update, frame, skills, hits, minions, bodies, reference
- [Saved data](saved-data.md) — every field of a saved session and character record, its limits and the version history, generated from `src/config/save.ts` by `npm run saved-data:doc` · save, persistence, session, character, version, validation, reference
- [Network messages](network-messages.md) — the relay's message types, refusal and drop wordings and limits, and the socket layer's wire format and settings, generated from `src/relay/core.ts` and `server/wire.ts` by `npm run relay:doc` · relay, network, messages, wire, websocket, sessions, seats, limits, reference
- [Making a Trial in Tiled](trials-in-tiled.md) — install Tiled, paint a map, place markers, set the map properties, import with `npm run trials:import` and read an error · tiled, trials, maps, import, tileset, designer
