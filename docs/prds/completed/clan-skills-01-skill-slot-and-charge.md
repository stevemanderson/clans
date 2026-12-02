# PRD: Clan skills 01: Skill slot and charge

Status: completed. 2026-12-01

### Problem
A whelp has one attack button and nothing else to press. There is nowhere for a clan's signature move to live.

### Goal
A second button, SKILL, on keyboard, mouse, pad and touch. Holding it charges the whelp's equipped skill while the whelp is rooted and steers the aim with the move stick, and letting go at full charge uses it. The slice ships with Drone's Power Swipe, so it is playable end to end.

### Users & Roles
- **All players**, on any device. Drone players get the first skill.

### Product Fit
The first step of [Clan skills](../clan-skills.md). Reuses the one-button aim rules ([Shared one-button combat](shared-one-button-combat.md)) and the clan table ([Clans](clans.md)).

### User Journeys Affected
Play only. Menus, the lobby and every other control are unchanged.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Charging: SKILL held, skill off cooldown
    Charging --> Idle: released before full
    Charging --> Ready: charge time reached
    Ready --> Idle: released, the skill is used and the cooldown starts
    Charging --> Idle: stalled, down, menu opened
    Ready --> Idle: stalled, down, menu opened
```

### Scope
**In scope**
- The SKILL action: control table row, keyboard, mouse, pad and touch bindings, the generated controls doc.
- A skill table in config, a skill slot on each party member, filled from the clan.
- The charge state machine, the root and the aim while charging, and a charge meter and aim marker on screen.
- Drone's Power Swipe, the first skill.
- The Stats tab shows the equipped skill.

**Out of scope**
- Choosing or changing skills. The slot is filled from the clan when it is locked in the lobby.
- Fireball, Lightning and Cursed (slices 02 and 03).
- Remapping the new key (see [Control remapping](../controls-remap.md)).

### Requirements
- **REQ-131 Skill table.** Skills are one config table (`src/config/skills.ts`), checked at startup, every error naming the skill. A skill has an id, a name, a charge time in seconds, a cooldown in seconds, and a kind with its own fields. Slice 01 has one kind, `sweep`: a damage multiplier on the whelp's Attack total, a reach in tiles and a half-angle in degrees.
- **REQ-132 Clan skill.** A clan names its skill by id, checked at startup (an unknown id fails with the clan's name). Drone's is Power Swipe.
- **REQ-133 Skill slot.** The party member holds an equipped skill id, set from its clan when the clan is locked in. The slot can be empty (a clan with no skill): SKILL then does nothing. The Stats tab shows the skill's name under the clan's attributes, or nothing when empty.
- **REQ-134 SKILL control.** A new button action `skill` in the control table with a binding for every device. Keyboard: `K`. Mouse: right click (the canvas's context menu is suppressed). Pad: X on the standard layout (index 2), and index 3 on the SN30 Pro profile. Touch: a SKILL button. In every menu, the lobby and the results screens it does nothing.
- **REQ-135 Touch button.** The SKILL button is on the right, above ATTACK and noticeably smaller than it (about 16 vh against ATTACK's 28), inside the same layout data and checked by the same layout validator. It has no drag-to-aim. While it is held it shows as pressed, and while the skill is cooling down it shows dimmed.
- **REQ-136 Charge.** While SKILL is held, the skill is off cooldown and the whelp is up and not stalled, the charge grows with frame time. Reaching the skill's charge time makes it ready. A ready skill stays ready, with no overcharge, until released.
- **REQ-137 Release.** Releasing before the charge is full cancels it: nothing is used and no cooldown starts. Releasing when ready uses the skill along the current aim, then starts the skill's cooldown.
- **REQ-138 Rooted.** While charging or ready the whelp does not move. Its move input steers the aim instead (REQ-139). The normal ATTACK does nothing, and its weapon cooldown still runs down.
- **REQ-139 Steering.** While charging or ready, the aim is the move input's direction whenever it is past the dead zone, and otherwise stays where it was. The auto-turn to the nearest creature and the follow-movement rule are off for the whole charge. The device's manual aim (mouse, right stick) still overrides, as it does in play.
- **REQ-140 Cooldown.** After use, SKILL cannot start a charge until the cooldown ends. A press during the cooldown is ignored and not queued, as for ATTACK. The cooldown shows on the whelp's HUD strip as seconds left, or nothing when ready.
- **REQ-141 Interrupts.** A charge is cancelled, with no cooldown, when the whelp is stalled by lightning, is downed, opens the pause menu or a page, or the scene changes. A whelp that respawns starts idle.
- **REQ-142 Charge feedback.** While charging, a meter above the whelp fills to full and changes look when ready, and an aim marker (a short line from the whelp along the aim) shows where the skill will go. Both are map-space objects the HUD camera ignores, and both are removed when the charge ends.
- **REQ-143 Safe maps.** On a safe map (the Academy) SKILL does nothing, as ATTACK does.
- **REQ-144 Power Swipe.** Drone's skill: charge 1.5 s, cooldown 4 s, `sweep`: a 2.0 multiplier, a reach of 3 tiles, a half-angle of 90 degrees. On use it hits every living creature within reach and inside the arc for the whelp's Attack total times the multiplier, rounded down, and plays a swing arc at that reach. Each creature hit rolls the weapon's effect and the clan's effects as a normal hit, and the whelp is credited for kills as for any hit. It works with any equipped weapon, melee or ranged.
- **REQ-145 Pure rules.** The charge state machine, the steering rule and the sweep's target choice are pure functions that name no device and no Phaser type, with tests.
- **REQ-146 Tables and docs.** `references/documents/controls.md` is regenerated with `npm run controls:doc` and the stale-doc test passes. Existing tests pass unchanged except where the new control row requires an edit.

### Edge Cases & Constraints
- **Both buttons at once.** If ATTACK is already held when SKILL starts charging, ATTACK is ignored until the charge ends. If SKILL is held when the whelp is stalled, the charge is cancelled and holding on does not restart it until released and pressed again.
- **A skill button held through a respawn or a scene change** does not start a charge: a charge starts only from a fresh press, as menus already treat a button held from the previous scene.
- **Right click on a touch screen** is not a thing. Touch's second button is the SKILL button.
- **No creature in the arc** is a miss, but the cooldown still starts.
- **Pad models:** the SN30 Pro reports X as index 3. The control doc shows both.
- **Placeholders:** every number here is a starting value to tune in play.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-131, REQ-132, REQ-133 | Tests: a skill with a bad field, a clan naming an unknown skill and a duplicate skill id each fail with their name. A Drone whelp's slot holds Power Swipe, and the Stats tab names it. |
| REQ-134, REQ-135, REQ-146 | Tests: the control row has every device column and the doc is current; the touch layout parses and has no overlap. By eye: K, right click, X and the touch button each start a charge, and none does anything in a menu. |
| REQ-136, REQ-137, REQ-140 | Pure tests of the state machine: charge, ready, early release, release when ready, cooldown, a press during cooldown. In play: tap to cancel with no cooldown shown, a full hold and release shows it. |
| REQ-138, REQ-139 | Tests of the steering rule. In play: the whelp stays put while charging, and the move stick turns the marker. |
| REQ-141, REQ-143 | Tests: each interrupt returns to idle with no cooldown. In play: the Academy does nothing; open the menu mid-charge and the charge is gone. |
| REQ-142 | By eye: meter, ready look and marker appear, follow the whelp and disappear. |
| REQ-144, REQ-145 | Tests: targets in and out of the arc and reach, rounding, rolled effects. In play: a swipe at three blobs hits all three for double damage. |
| All | `npm test` and `npm run build` pass. Play with ATTACK alone is unchanged. |

### Build notes
- A downed whelp keeps its running cooldown (it is not a free reset), and its charge ends with none started.
- The skill used on release goes where the marker pointed: the frame it is used still steers, and does not turn to a close creature.
- The touch button's dim is set once a frame from the cooldown, so it clears after a respawn.

### Open Questions
- **Release before full.** This draft cancels with no cost. The alternatives are a weaker use scaled by the charge, or a cancel that still starts the cooldown.
- **Power Swipe's numbers** (2.0, 3 tiles, 180 degrees, 1.5 s, 4 s) are starting values.

### Where to start
- `src/config/input.ts:8`: add `skill` to `ButtonAction` and a row to `CONTROLS` after `attack` (`:45`), and a profile entry in `PAD_PROFILES` (`:66`) for the SN30 Pro. `src/input/InputActions.ts:20` (`BUTTON_ACTIONS`) gets it too, and `keyboardSource` (`:166`) adds `skill` to `down` when `pointer.rightButtonDown()`. Suppress the context menu on the canvas in the constructor.
- `src/config/touch.ts:34` (`TOUCH_LAYOUT`): add the button. `validateTouchLayout` already checks overlaps.
- New `src/config/skills.ts` and `src/state/skill.ts` (the charge). Model the table and its `validateSkills` on `src/config/weapons.ts` and `validateWeapons` in `src/state/weapons.ts`, and model the stepper on `stepAttack` in `src/state/combat.ts:52`.
- `src/config/clans.ts:35` and `validateClans` in `src/state/clans.ts:10`: add the clan's `skill` id.
- `src/state/party.ts:31` (`createPartyMember`): hold the skill id, set where the clan locks in (`LobbyScene`).
- `src/scenes/AcademyScene.ts:731` (`movePlayers`): the charge goes where `p.whelp.move` and `stepAutoAim` are called. Skip the move and the auto-aim while charging, steer instead, and call a new `useSkill` beside `swing` (`:796`). `swing` is the model for hitting: `nearestInAim`, `hitCreature`, `frameHits.push`, `applyHitEffects`, `playSwingArc`.
- The charge meter and marker are small entities beside `src/entities/SwingArc.ts`. The HUD cooldown text goes in `src/entities/Hud.ts`.
- Tests: `tests/combat.test.ts` for the pattern, new `tests/skill.test.ts`, and `tests/clans.test.ts` for the clan check.
