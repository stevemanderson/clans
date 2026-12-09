# PRD: Skill tree

Status: completed. 2026-12-09
> Built as four slices: earning SP, trees and the Skills tab, upgrades, passives. Requirement IDs are `REQ-TREE-n`. Names, costs and numbers in the first trees are placeholders to tune in play.

### Problem
A whelp's skills come only from its clan, and nothing grows. A skill is a row on the Stats tab among the one to three that were handed over, and meeting a Trial's goals does nothing for it. The design has always been a skill tree with many skills, magic among them.

### Goal
Each clan has a skill tree. A whelp earns skill points (SP) by meeting Trial goals, spends them in a new Skills tab to unlock the tree's skills, upgrades and passives, and chooses which unlocked skill it carries. Clans keep their identities.

### Users & Roles
- **Players:** build a whelp over many Trials, and feel a clan's specialty grow.
- **Designer (Steve):** sets what each Trial goal pays, and adds a node or a tree as config.

### Product Fit
Finishes the thread started by [Clan skills](clan-skills.md), which gave each clan one skill on one button, and [Raise Dead 02](raise-dead-02-skill-choice.md), which gave a clan a list and a picker. The picker becomes the end of a longer path. It also gives Trial goals a lasting reward beside the first-completion items.

### User Journeys Affected
The pause menu gains a Skills tab, and completing a Trial gains a second reward.

```mermaid
flowchart LR
    trial[Complete a Trial] --> pay[Each goal not yet earned pays SP]
    pay --> tab[Skills tab]
    tab --> unlock[Unlock a node whose requirements are met]
    unlock --> equip[Equip an unlocked skill]
    equip --> play[SKILL charges it in the next fight]
```

### Scope
**In scope**
- SP paid by Trial goals, with the amount set on the Trial.
- A tree per clan as config: nodes of three kinds (skill, upgrade and passive), their costs and requirements.
- A Skills tab on the pause menu: see the tree, move a cursor, unlock a node, equip a skill.
- Retiring the Stats tab's Skill row.
- Saving earned goals and unlocked nodes with the whelp.

**Out of scope (for this series)**
- New skills. Each gets its own PRD later.
- Learning another clan's skills.
- A second equipped skill and a second skill button.
- Other sources of SP, such as level milestones.

### Design

**Decided**
- **SP comes first from Trial goals.** Other sources may follow later.
- **The amount a goal pays is configurable.** Every goal pays 1 SP for now.
- A clan's tree starts with the skills it has now. A clan's first skill is unlocked from the start, and the rest of its list stays reachable.
- A whelp carries one skill at a time, on the SKILL control.
- Unlocking costs SP, never stat points.
- **Three kinds of node:** a skill node grants a skill, an upgrade node changes the numbers of one skill, and a passive node gives the whole whelp a permanent bonus. All three are in this series.
- **More clans are coming.** A tree is data, and the tab, rules and checks name no clan.
- **No respec.** An unlocked node stays unlocked.

**Decided: earning SP**
- A goal pays **once per whelp**. Replaying the Trial pays nothing more.
- It pays when the Trial is **completed**, to every whelp in the party, downed or not. A goal met in a failed run pays nothing.
- What has been earned is recorded **on the whelp**, not the session. Reward items are tracked by session, but doing that here would let a character earn the same goal again in each new session.
- A whelp's SP is **worked out, not stored**: what its earned goals pay now, less the cost of its unlocked nodes, never below zero. Changing an amount or a cost therefore applies to every whelp, and nothing unlocked is taken away.
- Today's 8 Trials hold 9 goals, so 9 SP can be earned. Each tree costs about 12, so a whelp has to choose.

**Decided: nodes**
- Each node has a **cost**, a list of **requirements** (all must be unlocked) and a **row and column** for drawing and cursor movement.
- A node with no requirements costs 0 and is always unlocked. A save holds only the nodes bought.
- A clan with **no tree** gets one made from its skill list, every skill unlocked at no cost.
- Raise Dead, Heal and Haste cost 1, 1 and 2 SP. A whelp from before the tree keeps the skill it carries.

**Decided: upgrades**
- An **upgrade** names one skill and a list of changes, each a numeric field and an amount to **add** (`raise-dead`, `minionLimit`, `+1`). A negative amount shortens a cooldown or charge.
- Upgrades apply to the skill first, then clan attributes. An upgrade counts while another skill is carried.

**Decided: passives**
- A **passive** is one of the four clan attribute kinds (`on-hit-effect`, `weapon-bonus`, `skill-cooldown`, `minion-life`) or a new `stat-bonus` (Max HP, Attack, Defence or Speed, a flat amount above 0).
- The **same kind adds together**: Shadow's 25% poison with a +10% passive is one 35% roll. A weapon bonus adds its percentage (+50% and +25% is +75%), a cooldown or minion life share adds, and a chance or share stays under its ceiling.
- A clan attribute passive is merged into the clan's own, so every rule that reads the clan's attributes reads it. A stat bonus is worked out from the tree and held on the whelp's stats for the session, never saved.
- A Max HP passive raises current HP by the same amount when bought, as a spent point does. Saved HP may be as high as Max HP plus the largest stage bonus plus the most Max HP any tree gives.
- A passive takes hold the moment it is bought. An upgrade or a skill still reaches the whelp when the menu closes.

**Decided: the Skills tab**
- The tree is drawn as a grid: unlocked nodes lit, available nodes outlined, locked ones dim, the equipped skill marked `*`. A line under it gives the node's name, what it does, its cost and what it needs, and the tab shows the SP held.
- Confirm on an available node unlocks it. Confirm on an unlocked skill equips it. Cancel closes the menu as on other tabs.

### The first trees (Decided, numbers to tune)
All names, costs and numbers are placeholders to tune in play. "Start" nodes are unlocked from the beginning. A cell is row, column.

**Shadow** (12 SP): lightning and poison

| Node | Kind | Does | Cost | Needs | Cell |
|---|---|---|---|---|---|
| Lightning | skill | start | 0 | | 1,2 |
| Long Bolt | upgrade | reach +2 tiles | 2 | Lightning | 2,1 |
| Venom | passive | poison chance +10% | 3 | Lightning | 2,2 |
| Fleet | passive | Speed +1 | 2 | Lightning | 2,3 |
| Broad Bolt | upgrade | width +0.5 tiles | 2 | Long Bolt | 3,1 |
| Storm Call | upgrade | cooldown -1 s | 3 | Venom | 3,2 |

**Drone** (12 SP): brute force

| Node | Kind | Does | Cost | Needs | Cell |
|---|---|---|---|---|---|
| Power Swipe | skill | start | 0 | | 1,2 |
| Long Swipe | upgrade | reach +1 tile | 2 | Power Swipe | 2,1 |
| Thick Scales | passive | Defence +2 | 2 | Power Swipe | 2,2 |
| Quick Swipe | upgrade | cooldown -1 s | 2 | Power Swipe | 2,3 |
| Crushing Swipe | upgrade | damage multiplier +0.5 | 3 | Long Swipe | 3,1 |
| Weapon Master | passive | sword and pike bonus +0.25 | 3 | Thick Scales | 3,2 |

**Cursed** (13 SP): fire and necromancy

| Node | Kind | Does | Cost | Needs | Cell |
|---|---|---|---|---|---|
| Fireball | skill | start | 0 | | 1,2 |
| Wide Blast | upgrade | burst radius +0.5 tiles | 2 | Fireball | 2,1 |
| Raise Dead | skill | grants Raise Dead | 1 | Fireball | 2,2 |
| Quick Flame | upgrade | Fireball charge -0.5 s | 2 | Fireball | 2,3 |
| Hellfire | upgrade | Fireball multiplier +0.5 | 3 | Wide Blast | 3,1 |
| Horde | upgrade | Raise Dead: raised +1, limit +1 | 3 | Raise Dead | 3,2 |
| Restless Dead | passive | minion life +25% | 2 | Raise Dead | 3,3 |

**Mystic** (12 SP): arcane and support

| Node | Kind | Does | Cost | Needs | Cell |
|---|---|---|---|---|---|
| Arcane Nova | skill | start | 0 | | 1,2 |
| Wide Nova | upgrade | reach +1 tile | 2 | Arcane Nova | 2,1 |
| Heal | skill | grants Heal | 1 | Arcane Nova | 2,2 |
| Vigour | passive | Max HP +5 | 2 | Arcane Nova | 2,3 |
| Focus | passive | skill cooldowns -10% | 3 | Wide Nova | 3,1 |
| Haste | skill | grants Haste | 2 | Heal | 3,2 |
| Wide Mending | upgrade | Heal radius +1 tile | 2 | Heal | 3,3 |

**Summoner** (12 SP): minions

| Node | Kind | Does | Cost | Needs | Cell |
|---|---|---|---|---|---|
| Summon | skill | start | 0 | | 1,2 |
| Greater Horde | upgrade | minion limit +2 | 2 | Summon | 2,1 |
| Lasting Bond | passive | minion life +25% | 2 | Summon | 2,2 |
| Tough Hide | passive | Max HP +5 | 2 | Summon | 2,3 |
| Pack Call | upgrade | summoned per use +1 | 3 | Greater Horde | 3,1 |
| Quick Call | upgrade | cooldown -2 s | 3 | Lasting Bond | 3,2 |

### Requirements (provisional)
- **REQ-TREE-1 Goal payout.** Each goal of a Trial pays a whole number of SP, 0 or more, 1 when the Trial does not say. A Trial written in code and one imported from Tiled can both set it, and a bad value fails the check naming the Trial and goal.
- **REQ-TREE-2 Earning.** A whelp records the Trial goals it has earned. Completing a Trial adds each of its goals the whelp lacks. The results screen shows the SP each player gained.
- **REQ-TREE-3 Balance.** A whelp's SP is what its earned goals pay now less the cost of its unlocked nodes, never below zero. A goal a Trial no longer has pays nothing.
- **REQ-TREE-4 Tree table.** Trees are one config table keyed by clan, checked at startup with every error naming the clan and node: unknown skill, a requirement that names no node or a node twice, a requirement cycle, a node the start cannot reach, a cost below zero, two nodes in one cell, an upgrade of a skill no node grants or of a field it does not have, upgrades that together make a skill invalid, an unknown passive kind.
- **REQ-TREE-5 Unlock and equip.** A node unlocks only when its requirements are unlocked and the whelp has its cost, all or nothing. Only a skill from an unlocked node can be equipped. A swap keeps the rules of Raise Dead 02: the cooldown is kept and a charge ends with none started.
- **REQ-TREE-6 Upgrades and passives.** An unlocked upgrade changes its skill's numbers for every use. Upgrades apply to the skill first, then clan attributes and passives. An unlocked passive applies whichever skill is carried. A Max HP passive raises current HP by the same amount.
- **REQ-TREE-7 Skills tab.** A new tab after Stats shows the opener's tree and SP, driven by the four directions, confirm and cancel on every device, and by clicks and taps.
- **REQ-TREE-8 Stats tab.** The Skill row and its cycling are removed. The tab still names the equipped skill.
- **REQ-TREE-9 Saving.** Characters and guest seats save their earned goals and unlocked nodes, with a new save version and an upgrade step for each change. An older whelp has no goals earned, and has its clan's start node and the node of its equipped skill unlocked.
- **REQ-TREE-10 More clans.** A new clan needs only its tree entry. Without one it gets a tree made from its skill list.
- **REQ-TREE-11 Pure rules and tests.** Payout, balance, unlock, equip, upgrade, cursor movement and tree checks are pure functions with tests.

### Edge Cases & Constraints
- **A character joining a group that has completed a Trial** can still earn its goals.
- **Two whelps of one clan** each have their own SP and unlocked nodes.
- **A guest** earns and spends like a character, and keeps it in the session's seat.
- **An existing character with a second skill equipped** keeps it. Its cost counts against SP earned later.
- **A goal added to a Trial** can be earned by completing that Trial again.
- **A removed Trial** leaves its earned goals in the record, paying nothing, so removing a map never makes a whelp unloadable.
- **A removed node** needs a save upgrade step, as removed items do now.
- **Saved HP** limits must allow for Max HP passives, or a healthy whelp's record is refused.
- **Touch and mouse:** a tap or click moves the cursor to a node, and a second one confirms, so a thumb never unlocks by accident.
- **Network play** (drafted, not built): whichever series is built second covers the Skills tab for a remote player.
- **State:** the rules have no Phaser import.

### Acceptance Criteria Per Requirement
| Requirements | Checked by |
|---|---|
| REQ-TREE-1 to 6, 9 to 11 | tests of the pure rules, table checks and save upgrade |
| REQ-TREE-2, 7, 8 | by-eye play: complete a Trial, see the SP, unlock a node, equip it, use it, replay and gain nothing, reload and keep it |

### Build Sequence (provisional)
Each slice ships and merges alone.

| # | Adds |
|---|---|
| 01 | SP from Trial goals: the amount on a Trial and in Tiled, earned goals on the whelp and in the save, shown on the results screen and Stats tab |
| 02 | The tree table and checks, unlock and equip rules, the Skills tab, the Stats row retired, and unlocked nodes in the save. Trees hold skill nodes only |
| 03 | Upgrade nodes and each tree's upgrades |
| 04 | Passive nodes and each tree's passives, with Storm Call and Quick Call that need one |

Between 01 and 02 SP is earned with nothing to spend it on.

### Open Questions
None.

### Where to start
The series is built. For a new kind of node or a new clan:
- `src/config/skill-trees.ts`: `TreeNode` (`skill`, `upgrade`, `passive`), `TREE_NODE_KINDS` and the trees. A new clan needs an entry here, or gets a free tree made from its skill list.
- `src/state/skillTree.ts`: unlock rules, `skillDefFor` (upgrades) and `validateSkillTrees`, which switches on the kind.
- `src/state/passives.ts`: `whelpClan` merges passives into the clan, and `refreshPassives` sets the stat bonuses on `WhelpStats.bonus`, which `maxHpTotal`, `speedTotal` and `whelpTotals` add in.
- `src/scenes/AcademyScene.ts`: `newPlayer` and `applySkillChoice` rebuild the whelp's clan and skill when it spawns and when the menu closes.
