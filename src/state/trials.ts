// Trials list rules (Academy and Trials 07, REQ-81). Pure functions with no Phaser import.
import { TrialDef, TRIALS } from "../config/trials";

// Checks the Trials list at startup: at least one entry, no two sharing an id, and every entry has a name and
// a description, so the menu always has something sane to show (Academy and Trials 07, scope).
export function validateTrials(trials: readonly TrialDef[] = TRIALS): void {
  if (trials.length === 0) {
    throw new Error("The Trials list is empty. Add at least one entry to config/trials.ts.");
  }
  const seen = new Set<string>();
  for (const trial of trials) {
    if (seen.has(trial.id)) {
      throw new Error(`Trial "${trial.id}" is listed twice. Remove the duplicate in config/trials.ts.`);
    }
    seen.add(trial.id);
    if (!trial.name.trim()) {
      throw new Error(`Trial "${trial.id}" has no name. Give it one in config/trials.ts.`);
    }
    if (!trial.description.trim()) {
      throw new Error(`Trial "${trial.id}" has no description. Give it one in config/trials.ts.`);
    }
  }
}
