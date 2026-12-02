# PRD: Support magic 02: Haste

Status: draft. 2026-12-02

### Problem
Heal is the only support skill. A team cannot speed each other up to cross a map or to reach a fight.

### Goal
Haste, a skill that makes every living whelp in a ring ahead of the caster move 1.5 times faster for 8 seconds. It is a new status effect, shown on the whelp, and picked on the Mystic's Stats tab.

### Users & Roles
- **Players** and the **designer (Steve)**, as in the [overview](support-magic.md).

### Product Fit
The second slice of [Support magic](support-magic.md). It reuses the `support` skill kind from [Heal](completed/support-magic-01-heal.md) and the status effects already in the game.

### User Journeys Affected
The Mystic's Stats tab skill row cycles three skills. See the overview's diagram.

### Scope
**In scope**
- The `haste` effect kind: its speed multiplier and duration, checked at startup.
- The speed rule: a hasted whelp's movement speed is multiplied, and it combines with Freeze's slow by multiplying.
- Haste as a `support` skill action.
- The whelp's indicator, the Stats tab line, and Haste in the Mystic's list after Heal.

**Out of scope**
- Hasting minions or creatures.
- Faster attacks, aim or skill timing. Only movement changes.
- Stacking: a repeat restarts the timer.

### Requirements
Copied from the [overview](support-magic.md), where the IDs are provisional until built.

- **REQ-SUP-7** Haste is a new kind of status effect in the effects module, with its speed multiplier and duration, checked at startup like the others, and it can be put on a whelp by a support skill with a chance of one.
- **REQ-SUP-8** A hasted whelp's movement speed is multiplied while the effect lasts. It combines with Freeze's slow by multiplying. Attack, aim and skill timing do not change.
- **REQ-SUP-9** Using Haste applies the effect to every living whelp in the ring, the caster included. A repeat restarts the timer and does not stack. The effect ends on its own, and is cleared when the whelp goes down, as the others are.
- **REQ-SUP-10** A hasted whelp shows its effect: a tint or glow in the colour of the effect, as the others do, and the Stats tab lists it while it lasts.
- **REQ-SUP-11** A use that hastes no one starts no cooldown, as for Heal.
- **REQ-SUP-12** Haste is in the Mystic's skill list, after Heal.

The across-the-series requirements in the overview (REQ-SUP-13, REQ-SUP-14) apply to this slice too.

### Edge Cases & Constraints
- **A repeat restarts the timer** and does not stack, as any effect does.
- **Freeze and Haste together** multiply: 0.5 times 1.5 is 0.75.
- **Effects end on their own** and are cleared when the whelp goes down, as the others are.
- **A use that hastes no one** starts no cooldown, as Heal does.
- **A pause or freeze** stops the timer, because effects are stepped below the gates.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-SUP-7 | Tests: the effect's checks pass and fail naming the effect for a bad multiplier or duration. |
| REQ-SUP-8, 9 | Tests: the speed multiplier alone and with freeze, a repeat restarting the timer, the effect clearing at its end and on going down. |
| REQ-SUP-10 to 12 | By eye: a hasted whelp shows its effect colour and the Stats tab lists it; Haste is third in the Mystic's list; a use that hastes no one starts no cooldown. |
| All | `npm test` and `npm run build` pass. By eye: a hasted whelp is noticeably faster. |

### Open Questions
- Numbers and colours are to tune in playtesting.

### Where to start
Build after [Heal](completed/support-magic-01-heal.md) has merged.
- `src/config/effects.ts`: `EffectKind` and `EFFECT_KINDS` (lines 5 and 8), a `HasteDef` in the `EffectDef` union (line 37), a `haste()` builder beside `freeze()` (line 44), and entries in `EFFECT_NAMES`, `EFFECT_VERBS` and `EFFECT_COLORS` (lines 56 to 70).
- `src/state/effects.ts`: `applyEffect` (line 45), `stepEffects` (line 58), `effectText` (line 111) and `validateEffect` (line 117) each take a branch for the new kind.
- `src/scenes/AcademyScene.ts`: `Player.effects` (line 103) is the whelp's scene-only effect slot, cleared when it goes down. `fx.speedFactor` is passed to `whelp.move` at line 833: find where it is computed from the effects and multiply haste in beside Freeze's slow.
- Haste is a `support` skill action: add it where Heal's action is handled in `useSkill` (line 893), applying the effect with a chance of one.
- `tests/effects.test.ts` for the patterns.
