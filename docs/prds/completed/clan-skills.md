# PRD: Clan skills

Status: completed. 2026-12-01

### Problem
Every whelp fights the same way: hold ATTACK and the equipped weapon swings or fires. Clans change a few numbers (Shadow's poison, Drone's sword bonus) but not what a player can do. A clan has no specialty you can feel in your hands.

### Goal
Each clan has a signature skill on a second button. You hold the button to charge it, rooted in place, steer where it will go with the move stick, and let go to use it. Drone hits hard in a wide swipe, the new Cursed clan throws a fireball, and Shadow calls lightning.

### Users & Roles
- **Players:** pick a clan for how it plays, and use its skill on keyboard, mouse, pad or touch.
- **Designer (Steve):** adds skills and clans as config.

### Product Fit
Builds on [Clans](clans.md): the clan was an identity and a stat bonus, and now it is also a way of fighting. It also makes room for later work the design already points at: a skill tree with many skills, magic, and necromancy for Cursed (Raise Dead, with monster bodies that linger).

### User Journeys Affected
Play only, plus one more clan in the lobby's clan choice.

```mermaid
flowchart LR
    idle[Idle] -- hold SKILL --> charging[Charging: rooted, move stick aims]
    charging -- release early --> idle
    charging -- charge full --> ready[Ready: still rooted, still aiming]
    ready -- release --> use[Skill fires along the aim]
    use --> cooldown[Cooldown]
    cooldown --> idle
```

### Scope
**In scope (the series):**
- A second action, SKILL, on every device, and a skill slot on each whelp that holds one skill from a skill table.
- Hold to charge, rooted, aiming with the move stick, and release to use.
- Three skills: Drone Power Swipe, Cursed Fireball, Shadow Lightning.
- A new clan, Cursed, whose skill is Fireball.

**Out of scope (later series):**
- The skill tree: how a whelp earns, unlocks or swaps skills. For now a whelp holds its clan's skill and there is no way to change it.
- Raise Dead, lingering monster bodies, and any other necromancy.
- Mana or any resource other than cooldown.
- A burn effect for Fireball.
- Enemies that use skills.

### Build Sequence
Each slice is built, verified and merged before the next starts, each in its own worktree and branch, and each ends with a working build. Requirement IDs continue from the Clans series (REQ-130).

| # | PRD | Adds |
|---|---|---|
| 01 | [Skill slot and charge](clan-skills-01-skill-slot-and-charge.md) | The SKILL control on every device, the skill table and slot, the charge, and Drone's Power Swipe |
| 02 | [Cursed and Fireball](clan-skills-02-cursed-and-fireball.md) | The Cursed clan and its Fireball |
| 03 | [Shadow Lightning](clan-skills-03-shadow-lightning.md) | Shadow's Lightning |

### Requirements
Each slice's PRD holds its own requirements: REQ-131 to REQ-146 in slice 01, REQ-147 to REQ-155 in slice 02 and REQ-156 to REQ-161 in slice 03.

### Edge Cases & Constraints
- **State:** the skill table, the charge and every skill's maths are plain config and pure functions with no Phaser import, testable without a renderer (stack decision).
- **Colours:** the effect colours (green, blue, yellow) tint creatures. A clan colour must not be mistaken for them or for the brute and join colours.

### Acceptance Criteria Per Requirement
Each slice's PRD states its own. The series is done when slice 03 is merged and three players, one of each clan, play a Trial: each charges and uses their own skill, each rooted while charging and steering with the move stick.

### Build notes
- All three slices are built: the SKILL control and Power Swipe (01), the Cursed clan and Fireball (02), and Shadow's Lightning (03).
- The series' playtest check, one whelp of each clan in a Trial, is Steve's to run.

### Open Questions
- **The skill tree.** The design is a tree with many skills, magic among them. It needs its own series: points, unlocks, a menu page. Until then the skill slot is filled from the clan.
- **Cursed's attribute.** Cursed starts with no clan attribute. Its necromancy attribute arrives with Raise Dead.
