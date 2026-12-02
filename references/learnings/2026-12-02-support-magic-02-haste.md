# Support magic 02: Haste — 2026-12-02
**What was built:** Haste, the Mystic's third skill: a `support` action that puts a new `haste` status effect on every living whelp in the ring ahead of the caster, the caster included. Speed ×1.5 for 8 seconds.

**Key decisions:**
- `haste` is an `EffectKind` with `HasteDef { chance, multiplier, durationSec }` and a `haste()` builder. `stepEffects` multiplies `speedFactor` by the multiplier, so it combines with Freeze by multiplying (0.5 × 1.5 = 0.75). A repeat restarts the timer, as for any effect.
- The support action is `{ kind: "haste", effect: HasteDef }`. `validateSkills` requires a haste effect with chance 1 and runs `validateEffect`, so errors name the skill.
- Haste helps its target, so nothing resists it: `RESIST_KINDS`/`ResistKind` (poison, freeze, lightning) drive armour resistances and the Stats resist lines, and `resistTo()` returns 0 for haste. Weapons and clan on-hit effects reject haste at startup, so only a support skill applies it.
- The Stats tab shows `Haste Ns` from `hasteText()`, read from `MenuContext.effects` when the menu opens (a snapshot; the menu pauses the scene). The HUD strip shows a fourth icon in the haste colour.
- Colours: effect `0xff4a2a`, cue `0xffc4b0`, both checked apart from clan, join, effect and creature colours in `tests/skill.test.ts`. Cooldown 12 s.

**Files changed:** `src/config/effects.ts`, `skills.ts`, `clans.ts`, `items.ts`; `src/state/effects.ts`, `armour.ts`, `skill.ts`, `weapons.ts`, `clans.ts`; `src/entities/StatsPage.ts`, `MenuPage.ts`; `src/scenes/AcademyScene.ts` (`useSupport`); `tests/skill.test.ts`.

**Left open:**
- Heal and Haste reach through walls (`useSupport` has no line-of-sight check).
- Four effect icons on a compact HUD strip are unchecked for width.
- `useSupport` finds the player by whelp; a whelp with no player is skipped.
- No test for "a use that hastes no one starts no cooldown" (scene code); only `refundCooldown` is tested.

**Not verified by test:** `AcademyScene.useSupport`, the whelp's glow and flash, and the Stats line on screen (Phaser). Numbers and colours are to tune in playtesting.

**Links:** [PRD](../../docs/prds/completed/support-magic-02-haste.md), [Support magic 01: Heal](2026-12-02-support-magic-01-heal.md).
