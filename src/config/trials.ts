// The Trials list (Academy and Trials 07, REQ-81): what the Trial select menu offers. For now this is one
// entry, the training ground; slice 09 grows it into the full Trial table. No Phaser import, so state code
// can read it too. Checked at startup by validateTrials() in state/trials.ts.
import type { MapDef } from "./maps";
import { TRAINING_GROUND } from "./maps";

export interface TrialDef {
  id: string;
  name: string;
  description: string;
  map: MapDef;
}

export const TRIALS: readonly TrialDef[] = [
  {
    id: "training-ground",
    name: "Training ground",
    description: "Fight the blobs roaming the open ground outside the Academy.",
    map: TRAINING_GROUND,
  },
];
