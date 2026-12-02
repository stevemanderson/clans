# Clan skills 01: Skill slot and charge — 2026-12-01

**What was built:** A second control, SKILL, on every device: `K` and right click on the keyboard device, X on a pad (index 3 on the SN30 Pro), and a small SKILL button above ATTACK on touch. Holding it charges the whelp's equipped skill. The whelp is rooted while it charges, and the move input steers the aim. Releasing early cancels for free, releasing at full charge uses the skill, and the skill then cools down. Drone's Power Swipe is the first skill: a half-circle sweep that hits every creature within 3 tiles for double the Attack total. A meter and an aim marker show the charge on the map, the cooldown shows on the whelp's HUD strip, and the Stats tab names the skill.

**Key decisions:**
- **The skill slot is a party field filled from the clan.** `Clan.skill` names a skill id, and `createPartyMember` copies it into `PartyMember.skill` (null when the clan has none). Nothing can change it yet, so a later skill tree only has to write that field. `validateClans` checks the id against the skill table.
- **A skill is a tagged union, like a clan attribute.** `SkillDef` holds the id, name, charge time and cooldown, plus the fields of its kind. Only `sweep` exists. Fireball and Lightning add `projectile-burst` and `bolt`: a member of the union, a branch in `validateSkills`, and a branch in the scene's `useSkill`.
- **The charge is one pure step.** `stepSkill(state, dt, held, def, canCharge)` returns the new state and whether the skill was used this frame. `canCharge` is false while stalled, on a safe map, or whenever the scene wants the charge ended.
- **`blocked` is what makes "a fresh press" work.** A state is blocked when it is new, when an interrupt ended a charge, or when a press arrived on cooldown. A blocked state starts no charge until the button is let go. That one flag covers a button held from the last scene, through a respawn or through a stall, and a press during the cooldown that must not be queued.
- **Interrupts keep the cooldown.** `interruptSkill` ends a charge and keeps a running cooldown. The scene calls it every frozen frame (pause menu, chest, shop, Trial select, countdown, results) and when a whelp goes down or respawns, so death is no free reset. A charge that is simply let go early starts no cooldown.
- **The frame a skill is used still steers.** The charge has already gone idle by then, so without a rule the normal auto-turn would snap the aim to a close creature and the sweep would go somewhere the marker did not show. `steerAim` (manual aim, else the move input, else hold) is used on the use frame too.
- **Touch dim is derived each frame.** `TouchControls.setCooling` is set from the cooldown in `updateHud`, so it clears on a respawn or after a menu without a separate reset path.
- **A right press is not a click.** `onPointerDown` ignores button 2, so a right click held for the skill is not also a menu click or a tap. The canvas's context menu is disabled.

**Patterns introduced:**
- `src/config/skills.ts` (the table), `src/state/skill.ts` (`stepSkill`, `interruptSkill`, `sweepTargets`, `skillDamage`, `validateSkills`, `findSkill`), `steerAim` in `src/state/aim.ts`.
- `SkillCharge` (meter and marker) in `src/entities/SkillCharge.ts`. `playSwingArc` takes an optional half-angle, so a wide skill draws its own arc.
- `hudModel(..., skillCooldownSec)` gives `skillText`, such as "SKILL 3s".
- `useSkill`, `stepPlayerSkill`, `showSkillCharge` and `interruptSkills` in `AcademyScene`.

**Files changed:**
- `src/config/input.ts`, `src/config/touch.ts`, `src/config/clans.ts`, `src/config/controls-doc.ts`, `src/config/skills.ts` (new)
- `src/state/skill.ts` (new), `src/state/aim.ts`, `src/state/clans.ts`, `src/state/party.ts`, `src/state/hud.ts`
- `src/input/InputActions.ts`, `src/input/TouchControls.ts`, `index.html`
- `src/scenes/AcademyScene.ts`, `src/scenes/LobbyScene.ts`, `src/entities/SkillCharge.ts` (new), `src/entities/Hud.ts`, `src/entities/SwingArc.ts`, `src/entities/MenuPage.ts`, `src/entities/StatsPage.ts`
- `tests/skill.test.ts` (new, added to `npm test`), `tests/controls.test.ts`, `references/documents/controls.md` (regenerated)

**Links:** [PRD Clan skills 01](../../docs/prds/completed/clan-skills-01-skill-slot-and-charge.md), [Clan skills series](../../docs/prds/completed/clan-skills.md), [Clans 02: Clan attributes](2026-12-01-clans-02-clan-attributes.md), [Shared one-button combat](2026-12-01-shared-one-button-combat.md)
