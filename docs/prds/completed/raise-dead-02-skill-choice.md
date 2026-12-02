# PRD: Raise Dead 02: Skill choice

Status: completed. 2026-12-01

### Problem
A clan names one skill and a whelp holds it for good. The Cursed clan is to have two, Fireball and Raise Dead, and a player must be able to pick between them.

### Goal
A clan can have several skills. The pause menu's Stats tab shows the equipped one on a row of its own, and left and right change it among the clan's skills.

### Users & Roles
- **Players** whose clan has more than one skill. With one skill, nothing changes.

### Product Fit
The first piece of the skill tree: an equipped skill slot with a choice, without points or unlocks. It fits the equipped-skill slot the design describes.

### User Journeys Affected
The pause menu's Stats tab gets a row.

```mermaid
flowchart LR
    open[Open the pause menu] --> stats[Stats tab: the Skill row]
    stats --> pick[Left and right cycle the clan's skills]
    pick --> close[Close the menu]
    close --> play[SKILL charges the chosen skill]
```

### Scope
**In scope**
- A list of skills on each clan, with its first as the starting skill.
- The Skill row on the Stats tab, and the choice carried to the whelp when the menu closes.
- Giving Cursed a second entry, so it can be chosen once slice 03 adds the skill. In this slice Cursed's list holds Fireball only.

**Out of scope**
- Raise Dead itself (slice 03).
- Unlocking skills, buying or finding them, or a skill that is not in the clan's list.
- Changing skill mid-charge. The menu freezes play, which ends a charge already.

### Requirements
- **REQ-169 Skill list.** A clan's `skill` becomes `skills`, a list of skill ids from the skill table, checked at startup (an unknown id or a duplicate fails, naming the clan). The first is the starting skill. An empty or missing list is a clan with no skill. Drone, Shadow and Cursed each keep their one skill.
- **REQ-170 Equipped skill.** The party member's `skill` stays the equipped skill id, set to the clan's first skill when the member is made, and may be changed only to one of its clan's skills.
- **REQ-171 Skill row.** The Stats tab shows a Skill row under the clan's lines, for a clan with at least one skill. With one skill it shows the name, as now, with no cursor. With more than one it takes a cursor row after Range, shows the equipped name between `<` and `>`, and left and right cycle through the clan's skills, wrapping at either end. Up and down reach it like any row.
- **REQ-172 Applied on close.** The choice reaches the whelp when the menu closes: its skill definition changes, and nothing changes while the menu is open. A choice that is the same as before changes nothing.
- **REQ-173 The slot keeps its cooldown.** Changing skill keeps the slot's running cooldown (it belongs to the slot) and ends any charge with no cooldown started, as every interrupt does. A swap is never a free reset.
- **REQ-174 Tests.** Pure tests for the list check, the cycling and wrapping, a choice outside the clan's list refused, and the cooldown kept across a swap. The Stats text for one skill is as it was.

### Edge Cases & Constraints
- **A clan with no skill** shows no Skill row and keeps SKILL doing nothing.
- **Two whelps of one clan** each hold their own choice.
- **The choice is not saved** between visits, as nothing else about a whelp is. It lasts as long as the party.
- **The other tabs** are unchanged, and a pad's left and right on the Stats tab do nothing on rows that take no choice.

### Acceptance Criteria Per Requirement
| REQ | How we verify |
|---|---|
| REQ-169, REQ-170 | Tests: a clan listing an unknown or duplicate skill fails naming the clan; a new member's skill is the clan's first; a skill outside the list is refused. |
| REQ-171 | By eye with a test clan holding two skills: the row appears only then, cycles and wraps. Drone, Shadow and Cursed show their name as before. |
| REQ-172, REQ-173 | In play with the test clan: swap, close, charge the new skill. Swap during a cooldown: the cooldown continues. |
| REQ-174 | `npm test` passes. |
| All | `npm run build` passes. Play with the three shipped clans is unchanged. |

### Build notes
- No shipped clan has two skills yet (Cursed's list holds Fireball only until slice 03 adds Raise Dead), so the Skill row cannot be reached in play in this slice. Its rules are pure and tested: `cycleSkill`, `skillRowText`, `equipSkill` and the clan list check. The Stats tab's drawing is by eye once slice 03 is merged.
- `equipSkill(member, id, clans?)` takes the clan table as an argument only so tests can use a clan with two skills.
- The slot's cooldown is the whole whelp's: a swap goes through `interruptSkill`, which keeps a running cooldown and ends a charge with none started.

### Open Questions
- **Should the choice survive going to the Academy and back?** It does: the party outlives the scene.

### Where to start
Build after [Lingering bodies](raise-dead-01-lingering-bodies.md) has merged.
- `src/config/clans.ts`: `Clan.skill` becomes `skills`; each clan entry and `validateClans` (`src/state/clans.ts`) change with it. `createPartyMember` (`src/state/party.ts`) takes the first.
- `src/entities/StatsPage.ts`: `ROW_COUNT` and `confirm` are per row; `left` and `right` are empty today. The skill line is added at the clan lines (`Skill: ...`).
- `src/entities/MenuPage.ts`: `MenuContext` carries the clan's skills and the equipped choice; the scene fills it where it fills `skill` today (`openMenu`, `this.menuContext.skill`). `closeMenu` in `src/scenes/AcademyScene.ts` writes the choice back to the party member and the `Player`: `skillDef`, and `interruptSkill` for the state, which keeps the cooldown.
- `tests/skill.test.ts` for the existing checks to update.
