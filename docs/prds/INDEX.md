# PRDs — Clans

Product requirements, one per feature, with numbered requirements (REQ-N). The Academy POC is built as a sequence of small PRDs in build order, each shipped and verified before the next starts.

## Academy POC (build order)

- [Academy POC](academy-poc.md) — overview: goal, scope and the nine-step build order for the first playable slice · draft
- [12b Bestiary unseen types](academy-poc-12b-bestiary-unseen.md) — enemy types show as "???" in the Bestiary until the whelp has defeated one · draft
- [17 Weapon stats and range](academy-poc-17-weapon-stats.md) — weapons add Attack and Range to the whelp: sword, bow and pike with their own values · draft

## Same-screen multiplayer

- [Same-screen multiplayer](same-screen-multiplayer.md) — series overview: up to four devices, each with its own whelp, on one shared screen · draft

## Controls

- [Standard controls](controls-standard.md) — one control table for every device, controller model profiles as data, and a generated control reference · draft

## Completed

- [01 Boot and blank map](completed/academy-poc-01-boot-blank-map.md) — game loads into an empty, bounded Academy map · completed
- [02 Player and placeholder whelp](completed/academy-poc-02-player-placeholder-sprite.md) — one whelp sprite on the map, with starting stats · completed
- [03 Player movement and input](completed/academy-poc-03-player-movement.md) — eight-way movement on keyboard and gamepad, through input actions · completed
- [04 HUD](completed/academy-poc-04-hud.md) — bottom status strip with HP, level and XP · completed
- [05 Training ground obstacles](completed/academy-poc-05-training-ground-obstacles.md) — obstacles the whelp collides with · completed
- [06 Wild creature](completed/academy-poc-06-wild-creature.md) — roaming creature that engages and deals contact damage · completed
- [07 Attack, defeat and respawn](completed/academy-poc-07-attack-defeat-respawn.md) — attack with cooldown, creature defeat, whelp respawn · completed
- [08 XP and levels](completed/academy-poc-08-xp-levels.md) — XP from defeats, levels 1 to 3 · completed
- [09 Loot and inventory](completed/academy-poc-09-loot-inventory.md) — fixed loot drop and the pause-menu inventory · completed
- [10 Menu tabs](completed/academy-poc-10-menu-tabs.md) — tab row on the pause menu; switch by mouse click, LB/RB on a controller, or Q/R on the keyboard · completed
- [11 Stats page](completed/academy-poc-11-stats-menu.md) — three whelp stats (Max HP, Attack, Defence) spent from level-up points on the Stats tab · completed
- [12 Bestiary](completed/academy-poc-12-bestiary-menu.md) — enemy types with their stats in one config table, shown read-only on the Bestiary tab · completed
- [13 Aim with mouse or right stick](completed/academy-poc-13-aim-mouse-and-stick.md) — attacks go where the mouse or right stick points, hitting the nearest creature in the aim cone · completed
- [14 Melee and ranged weapons](completed/academy-poc-14-melee-and-ranged-weapons.md) — claw (melee swing) and spit (aimed projectile), chosen on the Stats tab · completed
- [15 Speed stat](completed/academy-poc-15-speed-stat.md) — the whelp gets a Speed stat, spent on the Stats tab, that sets its movement speed · completed
- [16 Inventory and equipment](completed/academy-poc-16-inventory-equipment.md) — 6x6 bag and equipment slots on the status screen; equip from the bag, start with a bow · completed
- [01 Join and per-device input](completed/same-screen-multiplayer-01-join-and-input.md) — join with a button or key press, up to four whelps, each driven by its own device · completed
- [02 Shared camera and HUD strips](completed/same-screen-multiplayer-02-shared-camera-and-hud.md) — one camera for every whelp, one HUD strip per whelp · completed
- [03 Per-whelp progression and respawn](completed/same-screen-multiplayer-03-per-whelp-progression.md) — own XP, loot and respawn for each whelp; creatures shared · completed
- [04 Player colors](completed/same-screen-multiplayer-04-player-colors.md) — each joined whelp and its HUD portrait get a color from a palette, by join order · completed
