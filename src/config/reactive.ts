// Reactive monster abilities (Monster abilities 01, REQ-MA-1 to REQ-MA-9). The kinds, the hit sources, and every number the
// abilities use. No Phaser import, so state code can read it too. An enemy type lists its abilities in config/enemy-types.ts
// and state/reactive.ts runs them. All values are placeholders, to be tuned in playtesting.
import { EffectDef, EffectKind, freeze, lightning, poison } from "./effects";

// Where a whelp's hit on a creature came from (REQ-MA-2): a weapon swing or projectile, a skill, or an effect landing.
export type HitSource = "physical" | "magic" | "status";
export const HIT_SOURCES: readonly HitSource[] = ["physical", "magic", "status"];

export type ReactiveKind = "counteract" | "recoil" | "prismatic";
export const REACTIVE_KINDS: readonly ReactiveKind[] = ["counteract", "recoil", "prismatic"];

// The effects Prismatic can put on a whelp (REQ-MA-6).
export type PrismaticKind = Extract<EffectKind, "poison" | "freeze" | "lightning">;
export const PRISMATIC_KINDS: readonly PrismaticKind[] = ["poison", "freeze", "lightning"];

// One ability on an enemy type (REQ-MA-1).
export interface ReactiveAbility {
  kind: ReactiveKind;
  // The hit sources that make it react. At least one.
  triggers: readonly HitSource[];
  // Chance to run when triggered and off cooldown, from 0 to 1.
  chance: number;
  // Seconds before it can run again, started when it runs. Zero or more.
  cooldownSec: number;
  // Prismatic only: the effect it puts on the attacker, fixed for the type.
  effect?: PrismaticKind;
}

// The abilities' numbers (REQ-MA-9).
// Counteract strikes for the creature's Attack times this.
export const COUNTERACT_ATTACK_MULTIPLIER = 1;
// Recoil: the part of a hit's damage a guarding creature does not take (0.5 halves it), and how long the guard lasts.
export const RECOIL_GUARD_SHARE = 0.5;
export const RECOIL_GUARD_SEC = 3;
// Prismatic's effects, each landing for sure when the ability runs, then cut by the whelp's resistance.
export const PRISMATIC_EFFECTS: Readonly<Record<PrismaticKind, EffectDef>> = {
  poison: poison(1),
  freeze: freeze(1),
  lightning: lightning(1),
};

// The Bestiary's clause for each ability (REQ-MA-8).
export const REACTIVE_NAMES: Readonly<Record<ReactiveKind, string>> = {
  counteract: "Counteract",
  recoil: "Recoil",
  prismatic: "Prismatic",
};
export const REACTIVE_TEXT: Readonly<Record<ReactiveKind, string>> = {
  counteract: "strikes back at whoever hits it",
  recoil: "guards itself, taking less damage for a while",
  prismatic: "puts a status effect on whoever hits it",
};
