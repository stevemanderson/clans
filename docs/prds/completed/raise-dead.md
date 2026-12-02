# PRD: Raise Dead

Status: completed. 2026-12-01

### Problem
A defeated monster vanishes at once, so a kill leaves nothing behind. The Cursed clan is meant to be necromancers, but its only skill, Fireball, is no different from any other clan's attack, and a clan can hold only one skill with no way to pick another.

### Goal
Monsters leave a body that lingers for a short while. A Cursed whelp can choose Raise Dead as its skill, charge it over a spot, and raise the bodies there as minions that fight creatures for it for a while.

### Users & Roles
- **Cursed players:** a second skill that turns kills into allies.
- **Every player:** sees bodies on the map, and can choose between the skills their clan has.
- **Designer (Steve):** tunes bodies and minions as config.

### Product Fit
Finishes the Cursed clan's identity from [Clan skills](clan-skills.md) and answers its open question about necromancy. The skill choice is the first piece of the skill tree the design brief points at, kept to the smallest form that Raise Dead needs.

### User Journeys Affected
Play, plus one new row on the pause menu's Stats tab.

```mermaid
flowchart LR
    kill[A creature is defeated] --> body[Its body lingers, then fades]
    body --> charge[Cursed whelp holds SKILL over the spot, steering]
    charge --> raise[Release: bodies in the area rise as minions]
    raise --> fight[Minions chase and hit creatures]
    fight --> kill
    fight --> crumble[A minion crumbles when its time runs out]
```

### Scope
**In scope (the series):**
- Lingering bodies for every defeated creature, in play and in Trials.
- A skill choice: a clan can hold several skills, and the Stats tab picks which one is equipped.
- Raise Dead as a Cursed skill, and the minions it raises.

**Out of scope (later work):**
- The skill tree: points, unlocks and skills from sources other than the clan.
- Monsters attacking minions. Minions cannot be hurt for now.
- Raising a whelp, or raising bodies of other kinds.
- Minions carrying items, using skills or applying status effects.
- A Cursed clan attribute.
- Looting or eating bodies, and any other use for them.

### Build Sequence
Each slice is built, verified and merged before the next starts, each in its own worktree, and each ends with a working build. Requirement IDs continue from Clan skills (REQ-161).

| # | PRD | Adds |
|---|---|---|
| 01 | [Lingering bodies](raise-dead-01-lingering-bodies.md) | A timed body where each creature is defeated, drawn and faded |
| 02 | [Skill choice](raise-dead-02-skill-choice.md) | A clan holds a list of skills, and the Stats tab picks the equipped one |
| 03 | [Raise Dead and minions](raise-dead-03-raise-dead-and-minions.md) | The skill, the minions and their behaviour |

### Requirements
Each slice's PRD holds its own: REQ-162 to REQ-168 in slice 01, REQ-169 to REQ-174 in slice 02 and REQ-175 to REQ-190 in slice 03.

### Edge Cases & Constraints
- **Bodies and minions are not creatures.** The creature list is indexed by Trial goals, kill credit and respawn timers, so a body or a minion never joins it. Each has its own list and its own pure rules, with no Phaser import (stack decision).
- **Trial goals do not change.** A defeated monster stays defeated for the goal count whatever happens to its body. Raising it does not undo the defeat.

### Acceptance Criteria Per Requirement
Each slice's PRD states its own. The series is done when slice 03 is merged and a Cursed whelp, in a Trial, kills a few monsters, chooses Raise Dead on the Stats tab, raises their bodies, and the minions fight and then crumble.

### Build notes
- All three slices are built: lingering bodies (01), skill choice (02), and Raise Dead with its minions (03).
- The series' playtest check is Steve's to run: in a Trial, a Cursed whelp kills a few monsters, picks Raise Dead on the Stats tab, raises their bodies, and the minions fight and crumble.

### Open Questions
- **Can monsters hurt minions?** This series says no, so a minion lasts its full time. Letting them be hit makes minions a real trade and needs a target rule for monsters.
- **Cursed's attribute.** Still none. A bonus to minion strength would suit it.
