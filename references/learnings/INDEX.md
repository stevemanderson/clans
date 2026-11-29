# Learnings — Clans

Feature history and decisions, newest first. One file per entry; open the entries that match your task.

- [Academy POC 16: inventory and equipment](2026-11-29-academy-poc-16-inventory-equipment.md) — items and slots are config (an item names a type, a type names its slots and options); the bag is a cell grid; the weapon is whatever sits in the weapon slot; cancel closes the menu only when the page has nothing to close · phaser, config, state, menu, inventory, input, validation
- [Academy POC 14: melee and ranged weapons](2026-11-29-academy-poc-14-melee-and-ranged-weapons.md) — the claw swings at close range and spit fires a projectile along the aim, both from one weapon table; the projectile stops at the first creature or wall; chosen on the Stats tab · phaser, combat, projectile, config, state, menu
- [Academy POC 13: aim with mouse or right stick](2026-11-29-academy-poc-13-aim-mouse-and-stick.md) — the attack swings along a mouse or stick aim and hits the nearest creature in reach and inside a 45-degree cone; aim rules are pure state, the input layer returns directions only; the attack is RT · phaser, input, state, aim, combat, test
- [Academy POC 12: bestiary](2026-11-29-academy-poc-12-bestiary-menu.md) — enemy stats are one table in src/config/enemy-types.ts; spawns name a type and an unknown type fails at startup; the Bestiary tab is a read-only page over a pure text function · phaser, config, menu, validation, state
- [Academy POC 05: training ground obstacles](2026-11-29-academy-poc-05-training-ground-obstacles.md) — obstacles are one list in src/config; layout errors throw at startup; the whelp moves one axis at a time so it slides along walls instead of stopping dead · phaser, collision, state, config, validation, test
- [Academy POC 04: HUD](2026-11-29-academy-poc-04-hud.md) — the HUD is its own zoom-1 camera over pure state, and the map camera stops above the strip so the whelp is never covered · phaser, camera, hud, layout, state
- [Academy POC 02: player and placeholder whelp](2026-11-29-academy-poc-02-player-placeholder-sprite.md) — whelp is an entity over plain state in src/state; spawn and stats are constants in src/config/whelp.ts; sprite is a generated texture at depth 10 · phaser, entity, state, sprite, placeholder
- [Academy POC 01: boot and blank map](2026-11-29-academy-poc-01-boot-blank-map.md) — map size is one constant in src/config; whole-number zoom keeps pixels crisp when the map fits, and smaller windows scale down · phaser, scene, camera, map, pixel-art

