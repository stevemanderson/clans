// Skill points from Trial goals (Skill tree 01, REQ-TREE-1 to REQ-TREE-3). Pure functions with no Phaser import.
// A whelp records the goals it has earned, and its points are worked out from the Trial table, never stored: tuning
// what a goal pays reaches every whelp that earned it.
import { DEFAULT_GOAL_SKILL_POINTS, TrialDef, TrialGoalType, TRIALS } from "../config/trials";
import type { Party } from "./party";

// How an earned goal is recorded: the Trial's id, a colon, the goal type. A goal type holds no colon, so the last one divides them.
export function goalKey(trialId: string, goal: TrialGoalType): string {
  return `${trialId}:${goal}`;
}

// What one of a Trial's goals pays.
export function goalSkillPoints(trial: TrialDef, goal: TrialGoalType): number {
  return trial.skillPoints?.[goal] ?? DEFAULT_GOAL_SKILL_POINTS;
}

// The points a whelp's earned goals pay now, before anything is spent (skillBalance() in skillTree.ts). A goal of a Trial that has gone, or that no longer has it, pays nothing.
export function earnedPoints(member: { earnedGoals: readonly string[] }, trials: readonly TrialDef[] = TRIALS): number {
  const earned = new Set(member.earnedGoals);
  let total = 0;
  for (const trial of trials) {
    for (const goal of trial.goals) {
      if (earned.has(goalKey(trial.id, goal))) {
        total += goalSkillPoints(trial, goal);
      }
    }
  }
  return total;
}

// Records a completed Trial's goals on every party member, downed or not, each once per whelp. Returns the points each gained,
// in party order, so a whelp that had them all gains 0.
export function earnTrialGoals(party: Party, trial: TrialDef): number[] {
  return party.map((member) => {
    let gained = 0;
    for (const goal of trial.goals) {
      const key = goalKey(trial.id, goal);
      if (!member.earnedGoals.includes(key)) {
        member.earnedGoals.push(key);
        gained += goalSkillPoints(trial, goal);
      }
    }
    return gained;
  });
}
