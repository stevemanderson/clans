# Skill tree 01: Skill points from Trial goals

Slice 1 of [Skill tree](../../docs/prds/completed/skill-tree.md): REQ-TREE-1 to 3, and the earned-goals part of REQ-TREE-9.

## What was built
- A Trial may set `skillPoints` per goal (`config/trials.ts`; the optional `skillPoints` map property in Tiled). A goal not named pays `DEFAULT_GOAL_SKILL_POINTS`, 1.
- `state/skillPoints.ts`: `earnTrialGoals()` records a completed Trial's goals on every party member, and `skillPoints()` works out the balance.
- `PartyMember.earnedGoals` holds `trialId:goal` strings, saved on characters and guest seats. The save version is 3, and an older whelp has none.
- The results screen adds `+N SP` to a player's line, and the Stats tab has a Skill points row.

## Decisions
- **Points are worked out, not stored.** Tuning what a goal pays reaches whelps that already earned it. Slice 02 subtracts node costs in `skillPoints()`.
- **Earned per whelp, not per group.** Reward items use the session's completed set; points do not, or a character could earn a goal again in each new session.
- **Earned goals are not checked against the Trial table.** Only the shape and goal type are. Removing a Tiled map must not make a saved character unloadable, unlike the session's `completed` list, which still needs `retireIds`.
