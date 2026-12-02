// Status effects (Status effects 01, REQ-110 to REQ-115). The effect kinds, their default strengths and their tint colours.
// No Phaser import, so state code can read it too. A weapon carries one effect (config/weapons.ts); state/effects.ts runs it.
// Checked at startup with the weapon table, by validateWeapons() in state/weapons.ts. Values are placeholders, to tune in playtesting.

export type EffectKind = "poison" | "freeze" | "lightning" | "haste";

// The order effects are listed and their tints cycle in.
export const EFFECT_KINDS: readonly EffectKind[] = ["poison", "freeze", "lightning", "haste"];

// The effects armour can resist: the harmful ones. Haste helps its target, so it has no resistance (Support magic 02).
export type ResistKind = Exclude<EffectKind, "haste">;
export const RESIST_KINDS: readonly ResistKind[] = ["poison", "freeze", "lightning"];

// Damage that falls off over time (REQ-111). Tick i lands i * intervalSec after the hit; the first lands on the hit. Ignores Defence.
export interface PoisonDef {
  kind: "poison";
  // Chance per landed hit, from 0 to 1 (REQ-110).
  chance: number;
  ticks: readonly number[];
  intervalSec: number;
}

// Slower movement for a while (REQ-112). slow is the part of the speed taken away: 0.5 halves it.
export interface FreezeDef {
  kind: "freeze";
  chance: number;
  slow: number;
  durationSec: number;
}

// Stalls the target for stallSec once every everySec, for durationSec (REQ-113). The first stall starts on the hit.
// A stalled fighter can't move or attack.
export interface LightningDef {
  kind: "lightning";
  chance: number;
  stallSec: number;
  everySec: number;
  durationSec: number;
}

// Faster movement for a while (Support magic 02, REQ-SUP-7). multiplier is the speed factor: 1.5 is half as fast again.
// It multiplies with Freeze's slow. Put on whelps by a support skill, with a chance of one.
export interface HasteDef {
  kind: "haste";
  chance: number;
  multiplier: number;
  durationSec: number;
}

export type EffectDef = PoisonDef | FreezeDef | LightningDef | HasteDef;

// Builders that fill in each kind's default strength, so the weapon table names only what differs.
export function poison(chance: number, strength: Partial<Omit<PoisonDef, "kind" | "chance">> = {}): PoisonDef {
  return { kind: "poison", chance, ticks: [5, 2, 1], intervalSec: 3, ...strength };
}

export function freeze(chance: number, strength: Partial<Omit<FreezeDef, "kind" | "chance">> = {}): FreezeDef {
  return { kind: "freeze", chance, slow: 0.5, durationSec: 5, ...strength };
}

export function lightning(chance: number, strength: Partial<Omit<LightningDef, "kind" | "chance">> = {}): LightningDef {
  return { kind: "lightning", chance, stallSec: 1, everySec: 5, durationSec: 15, ...strength };
}

export function haste(chance: number, strength: Partial<Omit<HasteDef, "kind" | "chance">> = {}): HasteDef {
  return { kind: "haste", chance, multiplier: 1.5, durationSec: 8, ...strength };
}

// A lightning stall that resistance cuts below this, in seconds, is skipped (Status effects 03, edge cases): one frame at 60 fps.
export const MIN_STALL_SEC = 1 / 60;

// The name shown on the inventory and Stats pages.
export const EFFECT_NAMES: Readonly<Record<EffectKind, string>> = {
  poison: "Poison",
  freeze: "Freeze",
  lightning: "Lightning",
  haste: "Haste",
};

// What an effect does to its target, as an attribute line reads it: "25% chance to poison on hit" (Clans 02, REQ-128).
export const EFFECT_VERBS: Readonly<Record<EffectKind, string>> = {
  poison: "poison",
  freeze: "freeze",
  lightning: "stall with lightning",
  haste: "haste",
};

// The colour an affected creature shows (REQ-115): green, blue and yellow, and red-orange for haste.
export const EFFECT_COLORS: Readonly<Record<EffectKind, number>> = {
  poison: 0x5ad15a,
  freeze: 0x5aa8ff,
  lightning: 0xffe14a,
  haste: 0xff4a2a,
};

// With more than one effect, the colour shown changes this often, in seconds (REQ-115).
export const EFFECT_COLOR_CYCLE_SEC = 0.3;
