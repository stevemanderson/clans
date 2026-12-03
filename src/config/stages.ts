// Growth stages (Growth stages PRD, REQ-1, REQ-2, REQ-4). No Phaser import, so state code can read them too.
// All values are placeholders, to be tuned in playtesting.
import type { WhelpStatKey } from "./stats";

// The bonus a stage adds to each stat total, after points are spent and the way equipment is (REQ-4).
export type StageBonus = Readonly<Record<WhelpStatKey, number>>;

export interface StageDef {
  id: string;
  // The name both sexes share, shown on the strip and the Stats tab (REQ-1). This table is its only source.
  name: string;
  // The level at which the stage begins (REQ-2). The first stage begins at level 1.
  startLevel: number;
  bonus: StageBonus;
}

// In order, from the youngest. Welp's bonus is zero, so a Welp has today's totals.
export const STAGES: readonly StageDef[] = [
  { id: "welp", name: "Welp", startLevel: 1, bonus: { maxHp: 0, attack: 0, defence: 0, speed: 0 } },
  { id: "fledgling", name: "Fledgling", startLevel: 10, bonus: { maxHp: 4, attack: 1, defence: 1, speed: 1 } },
  { id: "integrum", name: "Integrum", startLevel: 25, bonus: { maxHp: 10, attack: 3, defence: 2, speed: 2 } },
];
