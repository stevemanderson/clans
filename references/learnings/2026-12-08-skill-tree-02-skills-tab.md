# Skill tree 02: Trees and the Skills tab

Slice 2 of [Skill tree](../../docs/prds/completed/skill-tree.md): REQ-TREE-4, 5, 7, 8 and 10, and the unlocked-nodes part of REQ-TREE-9.

## What was built
- `config/skill-trees.ts`: a tree per clan, skill nodes only. `state/skillTree.ts` has unlock, balance, node states and the startup checks; `state/skillTreeLayout.ts` places the boxes.
- `entities/SkillsPage.ts`: the new tab. The Stats tab's Skill row is gone.
- `PartyMember.unlocked` is saved (version 4). `equipSkill()` now takes only an unlocked skill.

## Decisions
- **Free nodes are not stored.** A node with no cost and no requirements is always unlocked, so a clan without a tree needs no special case.
- **The tab equips as the old row did:** it sets `MenuContext.skill`, and the scene applies it when the menu closes, so the cooldown rules are unchanged.
- **A click only confirms on the second press of the same node**, tracked apart from the cursor, which starts on a node and follows the mouse.
- **The upgrade to version 4 unlocks the carried skill's node**, so nobody loses the skill they had.

## Watch for
- To drive the game headless: the lobby starts on `I` (not Enter), and each key press needs to be held a few hundred milliseconds. The Python package must be installed into the Playwright container.
- To try unlocking without playing Trials, temporarily give `createPartyMember` some `earnedGoals`, then restore it.
