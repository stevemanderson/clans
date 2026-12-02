# PRD: Skill tree

Status: draft (work in progress). 2026-12-02

> **This PRD is a work in progress.** What is settled is marked **Decided**. What is a proposal is marked **Proposed**, and may change when the open questions are answered. The requirement IDs are provisional (`REQ-TREE-n`), and the build sequence is a first guess. Do not build from it until the open questions at the end are answered.

### Problem
A whelp's skills come only from its clan, and nothing grows. Level-ups give stat points and nothing for skills, so a player's choice of skill is a row on the Stats tab among two or three that were handed over. The design has always been a skill tree with many skills, magic among them.

### Goal
Each clan has a skill tree. A whelp earns skill points as it levels, spends them in a new Skills tab to unlock the skills and upgrades the tree offers, and chooses which unlocked skill it carries. Clans keep their identities: Drone's tree is brute force, Cursed's is necromancy, Shadow's is poison and lightning.

### Users & Roles
- **Players:** build a whelp over many runs, and feel a clan's specialty grow.
- **Designer (Steve):** adds a skill, an upgrade or a branch as config.

### Product Fit
Finishes the thread started by [Clan skills](completed/clan-skills.md), which gave each clan one skill on one button, and [Raise Dead 02](completed/raise-dead-02-skill-choice.md), which gave a clan a list and a picker. The picker becomes the end of a longer path. It also gives levels past the third something to mean, as there is [no level cap](completed/no-level-cap.md).

### User Journeys Affected
The pause menu gains a Skills tab, and levelling up gains a second reward.

```mermaid
flowchart LR
    kill[Defeat creatures] --> level[Level up]
    level --> stat[Stat point: Stats tab, as now]
    level --> skill[Skill point: Skills tab]
    skill --> unlock[Unlock a node whose requirements are met]
    unlock --> equip[Equip an unlocked skill]
    equip --> play[SKILL charges it in the next fight]
```

### Scope
**In scope (Proposed)**
- Skill points: a second reward on a level-up, held in the party record.
- A tree per clan as config: nodes of three kinds (skill, upgrade and passive), their costs and their requirements. A new clan is a new tree entry and nothing more.
- A Skills tab on the pause menu: see the tree, move a cursor, unlock a node, equip a skill.
- Retiring the Stats tab's Skill row, since the Skills tab equips.
- New skills, so each tree has something to grow into. **TODO:** which ones.

**Out of scope (for this series)**
- Learning another clan's skills.
- More than one equipped skill and a second skill button.
- Saving a whelp between visits. Progress lives in the party, in memory, as everything else does.

### Design

**Decided**
- A clan's tree starts with the skills it has now: Drone's Power Swipe, Cursed's Fireball and Raise Dead, Shadow's Lightning. A clan's first skill is unlocked from the start, as the starting skill is today, and the rest of its list stays reachable.
- A whelp carries one skill at a time, on the SKILL control, as it does today.
- Unlocking costs skill points, never stat points.
- **Three kinds of node exist:** a skill node grants a skill, an upgrade node changes the numbers of one skill, and a passive node gives the whole whelp a permanent bonus. All three are in this series.
- **More clans are coming.** A clan's tree is data in the tree table, so adding a clan adds a tree and changes no code. The tab, the rules and the checks name no clan.
- **Points cannot be taken back.** There is no respec: an unlocked node stays unlocked, and a point spent is spent.

**Proposed**
- A node is one of three kinds. A **skill** node grants a skill from the skill table. An **upgrade** node changes the numbers of one skill (for example, Raise Dead's minion limit from 3 to 4), and matters only while that skill is carried. A **passive** node gives the whole whelp a permanent bonus with nothing to equip or press (for example +2 Defence, or Shadow's poison chance from 25% to 35%). **TODO:** how an upgrade changes a skill's numbers, and what a passive can be (see TODO).
- Each node has a **cost** in skill points and a list of **requirements**: nodes that must be unlocked first. A node whose requirements are met is available, and one whose are not is locked.
- Each tree is a grid of rows and columns, so the tab can draw it and the cursor can move on it. Position is data on the node.
- Skill points are a second currency, separate from the stat point. **TODO:** how many, and from where (see Open Questions).
- The Skills tab draws the tree as a grid: unlocked nodes lit, available nodes outlined, locked ones dim, with the cursor on one. A line under the grid says the node's name, cost and what it needs. Confirm on an available node spends its cost and unlocks it. Confirm on an unlocked skill equips it. Cancel closes the menu as on the other tabs.
- The equipped skill and the unlocked set are in the party record, with the clan.

An example tree for the Cursed clan, with placeholders after the two skills that exist: an upgrade, a passive and a new skill:

```mermaid
flowchart TD
    fireball["Fireball (start)"]
    raise["Raise Dead (cost 1)"]
    bigball["Greater Fireball (upgrade, cost 2)"]
    horde["Horde (upgrade: more minions, cost 2)"]
    plague["Plague Cloud (new skill, cost 3)"]
    chill["Grave Chill (passive: resist freeze, cost 1)"]
    fireball --> raise
    fireball --> chill
    fireball --> bigball
    raise --> horde
    bigball --> plague
    horde --> plague
```

### Requirements (provisional)
- **REQ-TREE-1 Skill points.** A party member holds a count of skill points, earned as it levels, beside the stat point. The Skills tab shows the count. **TODO:** how points are earned (a level grants one is the working guess).
- **REQ-TREE-2 Tree table.** Trees are one config table, keyed by clan, checked at startup with every error naming the clan and the node: unknown skill, a requirement that names no node or a node twice, a requirement cycle, a node no start can reach, a cost below zero, two nodes in one cell, an upgrade that names a skill no node of its clan grants, a passive of an unknown kind. A clan with no tree keeps the list it has, and a new clan needs only its entry in the table.
- **REQ-TREE-3 Unlocked set.** A party member holds the ids of its unlocked nodes, which starts as the clan's start node. A node can be unlocked only when its requirements are all unlocked and the member has the points for its cost, and unlocking is all or nothing.
- **REQ-TREE-4 Equip.** A member's equipped skill is one of the skills its unlocked nodes grant. Equipping one it has not unlocked is refused. The skill choice from Raise Dead 02 keeps its rules: the swap goes through the same function, the slot's cooldown is kept, and a charge ends with none started.
- **REQ-TREE-5 Skills tab.** A new tab after Stats shows the tree for the opener's clan and its points, as above, driven by the four direction controls, confirm and cancel on every device, and by clicks and taps on a node. The tab list stays one entry in `config/menu-tabs.ts`.
- **REQ-TREE-6 The Stats row goes.** The Stats tab's Skill row and its left and right cycling are removed, and the tab shows the equipped skill's name as it does for a clan with one skill. Equipping lives on the Skills tab.
- **REQ-TREE-7 New skills.** **TODO.** Each clan's tree should grow past the skills it has now. Which skills, and whether upgrades count, are not decided.
- **REQ-TREE-9 Node kinds.** A node is a skill, an upgrade or a passive. A skill node grants its skill when unlocked. An upgrade node, once unlocked, changes the named skill's numbers for every use of it. A passive node, once unlocked, applies its bonus to the whelp for as long as it is unlocked, whichever skill is carried. Upgrades and passives are data in the node, not code in the scene. **TODO:** how they are expressed.
- **REQ-TREE-10 More clans.** The tree table, its checks, the tab and the unlock and equip rules name no clan. A clan added to `config/clans.ts` with a tree entry works with no other change. A clan with no tree entry keeps its skill list, as now.
- **REQ-TREE-8 Pure rules and tests.** The unlock rule, the requirement check, the cursor's movement on the grid and the tree's validity are pure functions, tested. The tab's drawing is the page's and is checked by eye.

### Edge Cases & Constraints
- **Two whelps of one clan** each have their own points and unlocked set.
- **A level gained in a Trial** adds its point at once and it can be spent at the next menu, as stat points can.
- **A clan with a tree of one node** shows a tab with that one node, already unlocked.
- **A new clan** (more are coming) has a tree of its own, and its first node is its starting skill. A clan added without a tree entry still plays with its skill list.
- **A passive or upgrade for a skill the whelp does not carry** still counts as unlocked and applies when that skill is carried, so a Cursed whelp that carries Fireball keeps its Raise Dead upgrade.
- **Touch and mouse:** a tap or click on a node moves the cursor to it, and a second one on the same node confirms, so a thumb never unlocks by accident.
- **A tree larger than the screen** needs scrolling or paging. A first tree is small enough to avoid it.
- **State:** the tree's rules are pure, with no Phaser import. The tab is a page like the Stats tab (stack decision).

### Acceptance Criteria Per Requirement
Provisional. In short: tests for REQ-TREE-1 to REQ-TREE-4 and REQ-TREE-8 as pure rules, a check of the table's errors for REQ-TREE-2, and by-eye play for REQ-TREE-5 to REQ-TREE-7: level up, open the Skills tab, unlock a node, equip it, and use it.

### Build Sequence (provisional)
Each slice would ship and merge alone.

| # | Adds |
|---|---|
| 01 | Skill points on the party record and the level-up grant, shown on the Stats tab |
| 02 | The tree table, its checks, and the unlock and equip rules for skill nodes, with each clan's tree holding the skills it has now |
| 03 | The Skills tab: drawing, cursor, unlock and equip, and the Stats row retired |
| 04 | Upgrade nodes: a way to change a skill's numbers, and the first upgrades |
| 05 | Passive nodes: a way to apply a permanent bonus, and the first passives |
| 06 | **TODO:** new skills for each clan |

### Decided
- Points cannot be taken back: no respec.
- All three kinds of node exist: skill, upgrade and passive.
- More clans are coming, so a clan's tree is data and no code names a clan.

### TODO
Not yet decided, and to be filled in before this PRD can be built from:
- **Skill points:** how many, and from where. One a level is a guess. Other options: one every two levels, points from Trial rewards, or a point for the first completion of each Trial.
- **How upgrades work:** a modifier layer on the skill table, so a node can change one number of one skill (reach, radius, minion limit, cooldown) and every use reads the modified skill. How a modifier is written, and whether it adds, multiplies or sets, is not decided.
- **What a passive can be:** which bonuses a passive node can give (Defence, Attack, speed, an on-hit effect chance, a minion limit), and whether they reuse the clan attribute kinds from `config/clans.ts` (`on-hit-effect`, `weapon-bonus`) so a clan's fixed bonus and an earned one are the same thing.
- **New skills:** which ones. Candidates by clan: Drone, a ground slam or a charge; Cursed, a curse that weakens creatures or a cloud of plague; Shadow, a poison cloud or a smoke step. Each probably needs its own PRD.

### Open Questions
1. **Can a whelp learn another clan's skills?** A trainer in the Academy, or a reward from a Trial, could teach a skill outside the tree. It changes what clans mean.
2. **One slot or more?** A second equipped skill needs a second button on every device. It is the natural next step and not in this series.
3. **Where do nodes sit?** A grid with explicit rows and columns is easy to draw and tedious to author. An automatic layout from the requirements needs a layout step and is harder to control.
4. **Does the Skill row really go?** Removing it makes the Skills tab the only place to equip, and a whelp with one skill would have no use for the tab.

### Where to start
Not ready to build. When the open questions are answered, the first slice starts here.
- `src/state/whelpStats.ts:17` (`unspentPoints`) and `src/state/xp.ts:45` (`grantXp`, `stats.unspentPoints += 1`): the level-up grant sits here, and a skill-point count sits beside it. `src/entities/StatsPage.ts:82` shows the stat points.
- `src/config/clans.ts` (`skills`) and `src/state/party.ts` (`skill`, `equipSkill`, `swapSkill`): the list and the equip rules the tree builds on.
- `src/config/menu-tabs.ts`: the one entry a new tab needs. `src/entities/StatsPage.ts` and `src/entities/BestiaryPage.ts` are the models for a page, and `src/entities/ChestPage.ts` for a grid with a cursor.
- `src/config/skills.ts` and `src/state/skill.ts` (`validateSkills`): the table a node's skill must be in.
