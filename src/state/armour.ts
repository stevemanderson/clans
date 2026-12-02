// Shields, armour and resistances (Status effects 03). Pure functions with no Phaser import, so they can be checked without
// a renderer. They take a list of worn items, so whelps (their equipped slots) and enemies (their armour list) share them.
import { EFFECT_NAMES, EffectDef, EffectKind, MIN_STALL_SEC, RESIST_KINDS, ResistKind } from "../config/effects";
import type { ItemDef } from "../config/items";
import type { Inventory } from "./inventory";

export type Resistances = Readonly<Record<ResistKind, number>>;

export const NO_RESISTANCES: Resistances = { poison: 0, freeze: 0, lightning: 0 };

// The items a whelp wears, each once: a two-hand weapon fills two slots but counts once.
export function wornItems(inv: Inventory): ItemDef[] {
  const worn: ItemDef[] = [];
  for (const item of Object.values(inv.equipped)) {
    if (item && !worn.includes(item)) {
      worn.push(item);
    }
  }
  return worn;
}

// The resistance to one effect kind: 0 for haste, which nothing resists.
export function resistTo(r: Resistances, kind: EffectKind): number {
  return kind === "haste" ? 0 : r[kind];
}

// A fighter's resistance to each effect: the sum over everything it wears, capped at 1 (REQ-121).
export function resistances(worn: readonly ItemDef[]): Resistances {
  const total: Record<ResistKind, number> = { ...NO_RESISTANCES };
  for (const item of worn) {
    for (const kind of RESIST_KINDS) {
      // Rounded so float error in the sum (0.1 + 0.2) doesn't round a poison tick down or leave a sliver below the cap.
      total[kind] = Math.min(1, roundFraction(total[kind] + (item.resist?.[kind] ?? 0)));
    }
  }
  return total;
}

// A fraction rounded to 9 places, to drop float error from adding and subtracting percentages.
function roundFraction(x: number): number {
  return Math.round(x * 1e9) / 1e9;
}

// The Defence everything worn adds (REQ-120).
export function armourDefence(worn: readonly ItemDef[]): number {
  return worn.reduce((sum, item) => sum + (item.defenceBonus ?? 0), 0);
}

// An effect as it lands on a fighter with resistance `r` to it (REQ-121): its strength and duration cut by r. Poison ticks
// are multiplied by 1 - r and rounded down, and a tick that rounds to 0 is skipped. Freeze's slow and duration, and
// lightning's stall and duration, are multiplied by 1 - r. Lightning's period stays, so the stalls come as often but are
// shorter. Returns null when nothing is left to apply: at 100% resistance, with every poison tick rounded away, or with a
// stall shorter than one frame. Resistance applies once, here, so changing armour does not change a running effect.
export function scaleEffect(def: EffectDef, r: number): EffectDef | null {
  const keep = roundFraction(1 - Math.min(1, Math.max(0, r)));
  if (keep <= 0) {
    return null;
  }
  if (keep === 1) {
    return def;
  }
  switch (def.kind) {
    case "haste":
      return def; // Nothing resists it (Support magic 02).
    case "poison": {
      const ticks = def.ticks.map((t) => Math.floor(t * keep)).filter((t) => t > 0);
      return ticks.length > 0 ? { ...def, ticks } : null;
    }
    case "freeze":
      return { ...def, slow: def.slow * keep, durationSec: def.durationSec * keep };
    case "lightning": {
      const stallSec = def.stallSec * keep;
      return stallSec < MIN_STALL_SEC ? null : { ...def, stallSec, durationSec: def.durationSec * keep };
    }
  }
}

// An armour item's detail lines (REQ-123): its Defence and each resistance it gives, e.g. "Defence +1", "Freeze resist 50%".
export function armourLines(item: ItemDef): string[] {
  const lines: string[] = [];
  if (item.defenceBonus !== undefined) {
    lines.push(`Defence +${item.defenceBonus}`);
  }
  for (const kind of RESIST_KINDS) {
    const r = item.resist?.[kind];
    if (r !== undefined && r > 0) {
      lines.push(resistLine(kind, r));
    }
  }
  return lines;
}

// "Freeze resist 50%".
export function resistLine(kind: ResistKind, r: number): string {
  return `${EFFECT_NAMES[kind]} resist ${Math.round(r * 100)}%`;
}

// Checks one item's Defence bonus and resistances at startup (REQ-120): Defence a number of 0 or more, each resistance a
// known effect kind from 0 to 1.
export function validateArmourItem(item: ItemDef): void {
  if (item.defenceBonus !== undefined && !(Number.isFinite(item.defenceBonus) && item.defenceBonus >= 0)) {
    throw new Error(`Item ${item.name} needs a Defence bonus of 0 or more. Fix config/items.ts.`);
  }
  for (const [kind, r] of Object.entries(item.resist ?? {})) {
    if (!RESIST_KINDS.includes(kind as ResistKind)) {
      throw new Error(`Item ${item.name} resists an unknown effect "${kind}". Use ${RESIST_KINDS.map((k) => `"${k}"`).join(", ")} in config/items.ts.`);
    }
    if (!(typeof r === "number" && Number.isFinite(r) && r >= 0 && r <= 1)) {
      throw new Error(`Item ${item.name}'s ${kind} resistance must be from 0 to 1. Fix config/items.ts.`);
    }
  }
}
