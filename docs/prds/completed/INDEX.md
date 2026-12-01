# Completed PRDs

Finished PRDs, each with its code built, in build order within each series.

- [Academy POC](academy-poc.md) — overview: goal, scope and the nine-step build order for the first playable slice · completed
- [Same-screen multiplayer](same-screen-multiplayer.md) — series overview: up to four devices, each with its own whelp, on one shared screen · completed
- [01 Boot and blank map](academy-poc-01-boot-blank-map.md) — game loads into an empty, bounded Academy map · completed
- [02 Player and placeholder whelp](academy-poc-02-player-placeholder-sprite.md) — one whelp sprite on the map, with starting stats · completed
- [03 Player movement and input](academy-poc-03-player-movement.md) — eight-way movement on keyboard and gamepad, through input actions · completed
- [04 HUD](academy-poc-04-hud.md) — bottom status strip with HP, level and XP · completed
- [05 Training ground obstacles](academy-poc-05-training-ground-obstacles.md) — obstacles the whelp collides with · completed
- [06 Wild creature](academy-poc-06-wild-creature.md) — roaming creature that engages and deals contact damage · completed
- [07 Attack, defeat and respawn](academy-poc-07-attack-defeat-respawn.md) — attack with cooldown, creature defeat, whelp respawn · completed
- [08 XP and levels](academy-poc-08-xp-levels.md) — XP from defeats, levels 1 to 3 · completed
- [09 Loot and inventory](academy-poc-09-loot-inventory.md) — fixed loot drop and the pause-menu inventory · completed
- [10 Menu tabs](academy-poc-10-menu-tabs.md) — tab row on the pause menu; switch by mouse click, LB/RB on a controller, or Q/R on the keyboard · completed
- [11 Stats page](academy-poc-11-stats-menu.md) — three whelp stats (Max HP, Attack, Defence) spent from level-up points on the Stats tab · completed
- [12 Bestiary](academy-poc-12-bestiary-menu.md) — enemy types with their stats in one config table, shown read-only on the Bestiary tab · completed
- [13 Aim with mouse or right stick](academy-poc-13-aim-mouse-and-stick.md) — attacks go where the mouse or right stick points, hitting the nearest creature in the aim cone · completed
- [14 Melee and ranged weapons](academy-poc-14-melee-and-ranged-weapons.md) — claw (melee swing) and spit (aimed projectile), chosen on the Stats tab · completed
- [15 Speed stat](academy-poc-15-speed-stat.md) — the whelp gets a Speed stat, spent on the Stats tab, that sets its movement speed · completed
- [16 Inventory and equipment](academy-poc-16-inventory-equipment.md) — 6x6 bag and equipment slots on the status screen; equip from the bag, start with a bow · completed
- [17 Weapon stats and range](academy-poc-17-weapon-stats.md) — weapons add Attack and Range to the whelp: sword, bow and pike with their own values · completed
- [01 Join and per-device input](same-screen-multiplayer-01-join-and-input.md) — join with a button or key press, up to four whelps, each driven by its own device · completed
- [02 Shared camera and HUD strips](same-screen-multiplayer-02-shared-camera-and-hud.md) — one camera for every whelp, one HUD strip per whelp · completed
- [03 Per-whelp progression and respawn](same-screen-multiplayer-03-per-whelp-progression.md) — own XP, loot and respawn for each whelp; creatures shared · completed
- [04 Player colors](same-screen-multiplayer-04-player-colors.md) — each joined whelp and its HUD portrait get a color from a palette, by join order · completed
- [Standard controls](controls-standard.md) — one control table for every device, controller model profiles as data, and a generated control reference · completed
- [01 Party outlives the scene](academy-and-trials-01-party-state.md) — whelp progress held in one party record outside the scene, so it survives a map change · completed
- [02 Maps as data](academy-and-trials-02-maps-as-data.md) — one scene runs any map definition; the training ground becomes the first · completed
- [03 Academy hub map](academy-and-trials-03-academy-hub-map.md) — safe Academy with four dorm rooms and the front door; temporary doors to and from the training ground; lobby-only join · completed
- [04 Bed](academy-and-trials-04-bed.md) — the use action next to a fixture; your own bed fully heals · completed
- [05 Chest](academy-and-trials-05-chest.md) — the chest page: a 12x12 per-player chest, moving stacks between chest and bag · completed
- [06 Ready area](academy-and-trials-06-ready-area.md) — a ready area at the front door, shown on each HUD strip · completed
- [07 Trial select menu](academy-and-trials-07-trial-select.md) — the group phase and a shared Trial select menu, driven by every joined device, that opens when every whelp is ready · completed
- [08 Countdown](academy-and-trials-08-countdown.md) — a cancellable 3-2-1 countdown over the menu between a pick and the Trial starting · completed
- [09 Trials from config](academy-and-trials-09-trials-config.md) — the Trial table and its startup checks; no monster respawn; whelps respawn at the start tile · completed
- [10 Goals and the boss](academy-and-trials-10-goals-and-boss.md) — both goal types with progress on screen, the boss Trial, completion and the completed mark · completed
- [11 Timer and wipe](academy-and-trials-11-timer-and-wipe.md) — a Trial timer the pause menu freezes; the Trial fails when every whelp is down · completed
- [12 Results and failure screens](academy-and-trials-12-results-screens.md) — time and per-player XP after a run; confirm returns to the dorm rooms · completed
