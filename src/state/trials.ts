// Trial table rules (Academy and Trials 07, REQ-81; Academy and Trials 09, REQ-84), and goal progress, completion and
// the completed set (Academy and Trials 10, REQ-87, REQ-97). Pure functions with no Phaser import.
import { ItemDef, itemDef, ITEMS } from "../config/items";
import { TRIAL_GOAL_TYPES, TrialDef, TrialGoalType, TRIALS } from "../config/trials";
import { EARNED_GOAL_MAX } from "../config/save";
import { validateCreatureSpawns } from "./creature";
import { goalKey } from "./skillPoints";
import { createBlockedTiles } from "./obstacles";
import { mapSolids } from "./props";
import { validateMap } from "./maps";

// The checks on one entry. Errors thrown here (or by the map checks under them) are wrapped by validateTrials so
// every message names the Trial.
function validateTrial(trial: TrialDef, items: readonly ItemDef[]): void {
  if (!trial.name.trim()) {
    throw new Error("it has no name. Give it one in config/trials.ts.");
  }
  if (!trial.description.trim()) {
    throw new Error("it has no description. Give it one in config/trials.ts.");
  }
  if (trial.map.safe) {
    throw new Error("its map is marked safe, so nothing could be fought. Set safe: false in config/trials.ts.");
  }
  // A Trial's map has no gate: a defeated whelp respawns at the start tile (REQ-88), so a respawn tile would be ignored.
  if (trial.map.respawn) {
    throw new Error("its map sets a respawn tile, but a Trial respawns whelps at the start tile. Remove it in config/trials.ts.");
  }
  // Size, obstacles, reachability of every open tile from the start tile, and each monster spawn (off the map, on
  // an obstacle, on the start tile, listed twice, unknown enemy type). A spawn on an open tile is reachable, since
  // validateObstacles proves every open tile is.
  validateMap(trial.map);
  if (trial.boss) {
    // The boss gets the same spawn checks, and may not share a tile with a monster. The monsters already passed
    // validateMap, so any error here is the boss's, and the message says so.
    const grid = { cols: trial.map.cols, rows: trial.map.rows };
    const blocked = createBlockedTiles(mapSolids(trial.map));
    try {
      validateCreatureSpawns([...trial.map.creatureSpawns, trial.boss], grid, trial.map.start, blocked, trial.map.name);
    } catch (e) {
      throw new Error(`the boss spawn (${trial.boss.col}, ${trial.boss.row}): ${(e as Error).message}`);
    }
  }
  if (trial.goals.length === 0) {
    throw new Error("it has no goals. Give it at least one in config/trials.ts.");
  }
  if (new Set(trial.goals).size !== trial.goals.length) {
    throw new Error("a goal is listed twice. Remove the duplicate in config/trials.ts.");
  }
  for (const goal of trial.goals) {
    if (!(TRIAL_GOAL_TYPES as readonly string[]).includes(goal)) {
      throw new Error(`unknown goal type "${goal}". Use one of: ${TRIAL_GOAL_TYPES.join(", ")}.`);
    }
    if (goal === "defeat-the-boss" && !trial.boss) {
      throw new Error('the goal "defeat-the-boss" needs a boss spawn. Add one in config/trials.ts.');
    }
    // With nothing to defeat, the goal would be met on the first frame and the Trial would end at once (REQ-87).
    if (goal === "defeat-all-monsters" && trial.map.creatureSpawns.length === 0 && !trial.boss) {
      throw new Error('the goal "defeat-all-monsters" needs at least one monster or a boss. Add one in config/trials.ts.');
    }
  }
  // An earned goal is saved as goalKey(), which the save checker caps: a longer one would stop the group being saved.
  if (trial.goals.some((goal) => goalKey(trial.id, goal).length > EARNED_GOAL_MAX)) {
    throw new Error("its id is too long to save an earned goal under. Shorten the id.");
  }
  for (const [goal, points] of Object.entries(trial.skillPoints ?? {})) {
    if (!(trial.goals as readonly string[]).includes(goal)) {
      throw new Error(`it sets skill points for "${goal}", which is not one of its goals. Fix it in config/trials.ts.`);
    }
    if (!Number.isInteger(points) || points < 0) {
      throw new Error(`the skill points for "${goal}" must be a whole number of 0 or more, not ${points}. Fix it in config/trials.ts.`);
    }
  }
  for (const reward of trial.rewardItems) {
    itemDef(reward.item, items);
    if (!Number.isInteger(reward.count) || reward.count < 1) {
      throw new Error(`reward "${reward.item}" needs a count of at least 1.`);
    }
  }
  // Shop 03, REQ-109: a restock has whole-number gold of 0 or more and items that exist, each with a count of 1 or more.
  const restock = trial.shopRestock;
  if (restock) {
    if (!Number.isInteger(restock.gold) || restock.gold < 0) {
      throw new Error(`its shop restock gold must be a whole number of 0 or more, not ${restock.gold}. Fix it in config/trials.ts.`);
    }
    for (const entry of restock.items) {
      itemDef(entry.item, items);
      if (!Number.isInteger(entry.count) || entry.count < 1) {
        throw new Error(`shop restock "${entry.item}" needs a count of at least 1.`);
      }
    }
  }
}

// Checks the Trial table at startup (REQ-84): at least one entry, no two sharing an id, and each entry passes
// validateTrial. Each error names the Trial by id, so a bad entry is easy to find.
export function validateTrials(
  trials: readonly TrialDef[] = TRIALS,
  items: readonly ItemDef[] = ITEMS,
): void {
  if (trials.length === 0) {
    throw new Error("The Trials list is empty. Add at least one entry to config/trials.ts.");
  }
  const seen = new Set<string>();
  for (const trial of trials) {
    if (seen.has(trial.id)) {
      throw new Error(`Trial "${trial.id}" is listed twice. Remove the duplicate in config/trials.ts.`);
    }
    seen.add(trial.id);
    try {
      validateTrial(trial, items);
    } catch (e) {
      throw new Error(`Trial "${trial.id}": ${(e as Error).message}`);
    }
  }
}

// Which of a run's creatures are down (REQ-87): one flag per monster spawn, in spawn order, and the boss's flag,
// or null in a Trial with no boss.
export interface TrialDefeats {
  monsters: readonly boolean[];
  boss: boolean | null;
}

// Splits a run's defeat flags, one per creature, into monsters and boss (REQ-87). The boss, if the Trial has one, is
// the last creature: the scene spawns it after the monsters (AcademyScene.freshCreatureStates()).
export function trialDefeats(trial: TrialDef, defeated: readonly boolean[]): TrialDefeats {
  if (!trial.boss) {
    return { monsters: defeated, boss: null };
  }
  return { monsters: defeated.slice(0, -1), boss: defeated[defeated.length - 1] ?? false };
}

// One goal's progress (REQ-87): whether it is met, and the line shown on screen for it.
export interface GoalProgress {
  goal: TrialGoalType;
  met: boolean;
  text: string;
}

// Each goal's progress, in the Trial's goal order (REQ-87). "defeat-all-monsters" counts every monster and the boss,
// if any, e.g. "Monsters 3 / 5". "defeat-the-boss" reads "Boss: not defeated" until the boss is down. A Trial with
// "defeat-the-boss" always has a boss (validateTrials); a missing one reads as not defeated, never as met.
export function goalProgress(goals: readonly TrialGoalType[], defeats: TrialDefeats): GoalProgress[] {
  return goals.map((goal) => {
    if (goal === "defeat-the-boss") {
      const met = defeats.boss === true;
      return { goal, met, text: `Boss: ${met ? "defeated" : "not defeated"}` };
    }
    const all = defeats.boss === null ? defeats.monsters : [...defeats.monsters, defeats.boss];
    const down = all.filter((d) => d).length;
    return { goal, met: down === all.length, text: `Monsters ${down} / ${all.length}` };
  });
}

// True once every goal is met (REQ-87). Checked once a frame after that frame's defeats are settled, so the last
// monster and the boss falling in the same frame complete the Trial once, that frame. No goals is never complete.
export function trialComplete(progress: readonly GoalProgress[]): boolean {
  return progress.length > 0 && progress.every((g) => g.met);
}

// The group's completed Trials, by id (REQ-97), held in memory for the session. A new set, so the caller's is unchanged.
export function markCompleted(completed: ReadonlySet<string>, trialId: string): ReadonlySet<string> {
  return new Set([...completed, trialId]);
}

// The name shown for a Trial's row in the select menu (REQ-97): marked once the group has completed it.
export function trialRowName(trial: TrialDef, completed: ReadonlySet<string>): string {
  return completed.has(trial.id) ? `${trial.name}  [completed]` : trial.name;
}
