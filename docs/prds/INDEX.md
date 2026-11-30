# PRDs — Clans

Product requirements, one per feature, with numbered requirements (REQ-N). The Academy POC is built as a sequence of small PRDs in build order, each shipped and verified before the next starts.

## Academy POC (build order)

- [12b Bestiary unseen types](academy-poc-12b-bestiary-unseen.md) — enemy types show as "???" in the Bestiary until the whelp has defeated one · draft

## Academy and Trials

- [Academy and Trials](academy-and-trials.md) — series overview: the core loop of a safe Academy hub with dorm rooms, a shared Trial select at the front door, and Trials as config-driven dungeon runs with goals, results and rewards · partial: REQ-94, REQ-95 built
- [03 Academy hub map](academy-and-trials-03-academy-hub-map.md) — safe Academy with four dorm rooms and the front door; temporary doors to the training ground; lobby-only join · draft
- [04 Bed](academy-and-trials-04-bed.md) — the use action next to a fixture; your own bed fully heals · draft
- [05 Chest](academy-and-trials-05-chest.md) — a 12x12 per-player chest page, moving stacks between chest and bag · draft
- [06 Ready area](academy-and-trials-06-ready-area.md) — a ready area at the front door, shown on each HUD strip · draft
- [07 Trial select menu](academy-and-trials-07-trial-select.md) — the group phase and a shared Trial select menu that opens when every whelp is ready · draft
- [08 Countdown](academy-and-trials-08-countdown.md) — a cancellable 3-2-1 between the pick and the Trial · draft
- [09 Trials from config](academy-and-trials-09-trials-config.md) — the Trial table and its startup checks; no monster respawn; whelps respawn at the start tile · draft
- [10 Goals and the boss](academy-and-trials-10-goals-and-boss.md) — both goal types with progress on screen, the boss Trial, completion and the completed mark · draft
- [11 Timer and wipe](academy-and-trials-11-timer-and-wipe.md) — a Trial timer the pause menu freezes; the Trial fails when every whelp is down · draft
- [12 Results and failure screens](academy-and-trials-12-results-screens.md) — time and per-player XP after a run; confirm returns to the dorm rooms · draft
- [13 Reward items](academy-and-trials-13-reward-items.md) — first-completion rewards into the bag, else the chest, else dropped · draft

## Completed

- [Completed PRDs](completed/INDEX.md) — every finished PRD: the Academy POC overview and 01 to 17, same-screen multiplayer overview and 01 to 04, and standard controls · completed
- [Academy and Trials 01: Party outlives the scene](academy-and-trials-01-party-state.md) — Each whelp's level, XP, stats and bag live on the Whelp entity inside AcademyScene, and create() builds them fresh.
- [Academy and Trials 02: Maps as data](academy-and-trials-02-maps-as-data.md) — The game's one map is built from module constants: MAP_COLS and MAP_ROWS, the gate tile, TRAINING_GROUND_OBSTACLES and CREATURE_SPAWNS.
