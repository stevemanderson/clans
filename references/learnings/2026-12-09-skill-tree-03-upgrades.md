# Skill tree 03: Upgrade nodes

Slice 3 of [Skill tree](../../docs/prds/completed/skill-tree.md): REQ-TREE-6 (upgrades) and REQ-TREE-9.

## What was built
- `TreeNode` is now a skill node or an upgrade node. An upgrade has a name, a target skill and a list of `{ field, add }` changes.
- `skillDefFor()` (`state/skillTree.ts`) gives a whelp's skill: the table's entry with every unlocked upgrade added. The scene builds `Player.skillDef` from it, and again when the menu closes, so an upgrade bought while the skill stays carried takes effect.
- `validateSkillTrees` checks an upgrade's target, its fields, and that each upgrade alone and all of a skill's together still pass `validateSkills`.
- Each tree has its upgrades. Nodes that need a passive wait for slice 04.

## Decisions
- **Changes only add.** A negative amount shortens a cooldown or charge, so there is no multiply or set.
- **The tree's node type is a union with `skill` only on skill nodes.** The upgrade's skill is `target`, so code that reads `.skill` cannot mistake an upgrade for a skill; the compiler found two such places in `save.ts`.
- **No save change.** Upgrade ids are node ids in the same `unlocked` list.

## Watch for
- `clanSkillDef` still applies clan attributes to the already upgraded skill, and the Skills tab's `context.skill` holds the table's skill: only the scene's `skillDef` carries upgrades.
- Never `pkill -f` a pattern that also appears in the command you run it from: it kills your own shell.
