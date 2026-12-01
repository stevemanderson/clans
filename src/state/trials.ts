// Trial table rules (Academy and Trials 07, REQ-81; Academy and Trials 09, REQ-84). Pure functions with no Phaser import.
import { ItemDef, itemDef, ITEMS } from "../config/items";
import { TRIAL_GOAL_TYPES, TrialDef, TRIALS } from "../config/trials";
import { validateCreatureSpawns } from "./creature";
import { createBlockedTiles } from "./obstacles";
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
    const blocked = createBlockedTiles(trial.map.obstacles);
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
  }
  for (const reward of trial.rewardItems) {
    itemDef(reward.item, items);
    if (!Number.isInteger(reward.count) || reward.count < 1) {
      throw new Error(`reward "${reward.item}" needs a count of at least 1.`);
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
