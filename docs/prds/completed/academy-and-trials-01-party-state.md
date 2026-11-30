# PRD: Academy and Trials 01: Party outlives the scene

Status: completed. 2026-11-30

### Problem
Each whelp's level, XP, stats and bag live on the `Whelp` entity inside `AcademyScene`, and `create()` builds them fresh. Moving the group to another map would wipe everyone's progress, so the rest of the series has nothing to build on.

### Goal
The group's progress lives in one party record that the lobby makes and every later scene receives. Starting a scene again with the same party keeps every whelp's progress. Nothing changes on screen.

### Users & Roles
- **Players:** see no change. The game plays as it does now.
- **Designer (Steve):** gets progress that will survive the Academy and Trial map changes in later slices.

### Product Fit
The first slice of the series in `academy-and-trials.md`. The overview's assumption is that progress carries between Trials in memory. This slice is the place that memory lives. It is groundwork only.

### User Journeys Affected
None. The lobby and the Academy behave as they do now.

### Scope
**In scope:**
- A party record in plain state (no Phaser): one member per joined device, in join order. Each member has the device id, the colour index, the whelp stats (level, XP, HP, stat points, stats) and the inventory (bag and equipment).
- The lobby makes the party and passes it to the Academy scene instead of the device list.
- The `Whelp` entity shows and moves a member's stats and inventory. It no longer creates them.
- Starting the scene with an existing party reuses the members. It doesn't make new ones.

**Out of scope:**
- Any second map or scene change (slices 02 and 03). This slice only makes them possible.
- The chest (slice 05), Trial progress (slices 09 to 13).
- The mid-game join still works until slice 03 removes it. A device that joins mid-game is added to the party.

### Requirements
- **REQ-94** Each joined player's whelp progress (level, XP, stats, stat points, bag and equipment) and device are held in one party record, outside any scene. Starting a scene again with the same party keeps all of it.

### Edge Cases & Constraints
- **HP is part of the progress.** A whelp that starts a scene again keeps its HP as it was. Slice 03 and later decide when HP is restored.
- **Scene-only state stays in the scene:** the whelp's position, attack cooldown, aim, respawn timer, sprite and HUD strip. None of these go in the party.
- **The game started without the lobby** (the scene's current keyboard-only default) gets a one-member party for the keyboard.
- **State:** the party is plain data, so it can be tested without Phaser (stack decision).

### Acceptance Criteria Per Requirement
- **REQ-94:** A unit test makes a party for two devices, changes the first member's XP, stats and bag, and checks that a second party lookup returns the same values. In the game, a regression play-through (lobby, two devices, fight, level up, loot, pause menu) behaves as before. A temporary restart of the Academy scene with the same party (removed before merge, or left as a test) keeps each whelp's level, XP and bag.

### Open Questions
- None.

### Where to start
- `src/scenes/AcademyScene.ts:59` `interface Player`, and `:145` `init()`, which takes `{ devices }` today. It takes `{ party }` instead.
- `src/entities/Whelp.ts:20-24`: `stats` and `inventory` are created here. Pass them in from the party member.
- `src/scenes/LobbyScene.ts:63`: `this.scene.start("AcademyScene", { devices })`. Build the party here.
- New `src/state/party.ts`, modelled on `src/state/players.ts` (plain functions, no Phaser), with `tests/party.test.ts` added to the `test` script in `package.json`.
- `src/scenes/AcademyScene.ts:307` `joinNewWhelp()` adds a member to the party for a mid-game join.
