// Status effect rules (Status effects 01). Pure functions with no Phaser import, so they can be checked without a renderer.
// They take an effect and a fighter's running effects, not a weapon, so enemies hitting whelps (slice 02) and clan
// attributes reuse them.
import {
  EFFECT_COLOR_CYCLE_SEC,
  EFFECT_COLORS,
  EFFECT_KINDS,
  EFFECT_NAMES,
  EffectDef,
  FreezeDef,
  HasteDef,
  LightningDef,
  PoisonDef,
} from "../config/effects";

// The effects running on one fighter, at most one of each kind (REQ-114). Values, never changed in place.
export interface ActiveEffects {
  // Seconds since the poison hit, and how many of its ticks have landed.
  poison?: { def: PoisonDef; sinceSec: number; ticksDone: number };
  // Seconds of slow left.
  freeze?: { def: FreezeDef; leftSec: number };
  // Seconds since the lightning hit.
  lightning?: { def: LightningDef; sinceSec: number };
  // Seconds of haste left (Support magic 02).
  haste?: { def: HasteDef; leftSec: number };
}

export const NO_EFFECTS: ActiveEffects = {};

// What the effects do to a fighter this frame.
export interface EffectsStep {
  effects: ActiveEffects;
  // Poison damage due this frame. It ignores Defence (edge cases).
  poisonDamage: number;
  // Multiplies the fighter's movement speed: 1 normally, 0.5 while frozen and 1.5 while hasted by default, 0.75 with both.
  speedFactor: number;
  // True while lightning stalls the fighter: it can't move or attack.
  stalled: boolean;
}

// True when a landed hit applies the effect (REQ-110). The roll is injected, so tests are repeatable.
export function rollsEffect(def: EffectDef, random: () => number = Math.random): boolean {
  return random() < def.chance;
}

// Starts an effect on a fighter (REQ-114). An effect of the same kind already running starts again from the beginning;
// other kinds keep running alongside it.
export function applyEffect(effects: ActiveEffects, def: EffectDef): ActiveEffects {
  switch (def.kind) {
    case "poison":
      return { ...effects, poison: { def, sinceSec: 0, ticksDone: 0 } };
    case "freeze":
      return { ...effects, freeze: { def, leftSec: def.durationSec } };
    case "lightning":
      return { ...effects, lightning: { def, sinceSec: 0 } };
    case "haste":
      return { ...effects, haste: { def, leftSec: def.durationSec } };
  }
}

// Moves a fighter's effects one frame on. The frame an effect is applied counts as its time 0: poison's first tick lands,
// freeze slows and lightning's first stall starts. An effect that has run its course is dropped.
export function stepEffects(effects: ActiveEffects, dtSec: number): EffectsStep {
  const next: ActiveEffects = {};
  let poisonDamage = 0;
  let speedFactor = 1;
  let stalled = false;

  // Poison (REQ-111): every tick due by the end of this frame lands now.
  if (effects.poison) {
    const { def, ticksDone } = effects.poison;
    const sinceSec = effects.poison.sinceSec + dtSec;
    let done = ticksDone;
    while (done < def.ticks.length && done * def.intervalSec <= sinceSec) {
      poisonDamage += def.ticks[done];
      done++;
    }
    if (done < def.ticks.length) {
      next.poison = { def, sinceSec, ticksDone: done };
    }
  }

  // Freeze (REQ-112): one slow, however many hits. It counts down from its duration.
  if (effects.freeze) {
    const { def, leftSec } = effects.freeze;
    speedFactor = 1 - def.slow;
    if (leftSec - dtSec > 0) {
      next.freeze = { def, leftSec: leftSec - dtSec };
    }
  }

  // Haste (Support magic 02, REQ-SUP-8): the speed is multiplied, with freeze's slow, while it lasts.
  if (effects.haste) {
    const { def, leftSec } = effects.haste;
    speedFactor *= def.multiplier;
    if (leftSec - dtSec > 0) {
      next.haste = { def, leftSec: leftSec - dtSec };
    }
  }

  // Lightning (REQ-113): stalled in the first stallSec of every everySec, measured from the hit, until durationSec.
  if (effects.lightning) {
    const { def, sinceSec } = effects.lightning;
    stalled = sinceSec % def.everySec < def.stallSec;
    if (sinceSec + dtSec < def.durationSec) {
      next.lightning = { def, sinceSec: sinceSec + dtSec };
    }
  }

  return { effects: next, poisonDamage, speedFactor, stalled };
}

// The colour an affected fighter shows now (REQ-115), or null with no effect. With several, it cycles through them in the
// order of EFFECT_KINDS, one every EFFECT_COLOR_CYCLE_SEC of `timeSec`.
export function effectColor(effects: ActiveEffects, timeSec: number): number | null {
  const kinds = EFFECT_KINDS.filter((k) => effects[k] !== undefined);
  if (kinds.length === 0) {
    return null;
  }
  const i = Math.floor(timeSec / EFFECT_COLOR_CYCLE_SEC) % kinds.length;
  return EFFECT_COLORS[kinds[i]];
}

// The Stats tab's line for a running haste, e.g. `Haste 6s`, or null with none (Support magic 02, REQ-SUP-10). Rounded up, as the skill timer is.
export function hasteText(effects: ActiveEffects): string | null {
  return effects.haste ? `${EFFECT_NAMES.haste} ${Math.ceil(effects.haste.leftSec)}s` : null;
}

// A weapon's effect as the inventory and Stats pages show it, e.g. `Poison 100%`.
export function effectText(def: EffectDef): string {
  return `${EFFECT_NAMES[def.kind]} ${Math.round(def.chance * 100)}%`;
}

// Checks one effect at startup: a known kind, a chance from 0 to 1, and positive strengths. `owner` names what carries it,
// e.g. "Weapon Sword", so the error says where to look.
export function validateEffect(def: EffectDef, owner: string): void {
  const kind = (def as { kind: unknown }).kind;
  if (!EFFECT_KINDS.includes(kind as EffectDef["kind"])) {
    throw new Error(`${owner} has an unknown effect kind "${String(kind)}". Use ${EFFECT_KINDS.map((k) => `"${k}"`).join(", ")}.`);
  }
  if (!(Number.isFinite(def.chance) && def.chance >= 0 && def.chance <= 1)) {
    throw new Error(`${owner}'s ${def.kind} chance must be from 0 to 1.`);
  }
  const positive = (name: string, value: unknown): void => {
    if (!(typeof value === "number" && Number.isFinite(value) && value > 0)) {
      throw new Error(`${owner}'s ${def.kind} ${name} must be a number above zero.`);
    }
  };
  switch (def.kind) {
    case "poison":
      if (!Array.isArray(def.ticks) || def.ticks.length === 0) {
        throw new Error(`${owner}'s poison needs at least one tick.`);
      }
      def.ticks.forEach((t, i) => positive(`tick ${i + 1}`, t));
      positive("intervalSec", def.intervalSec);
      break;
    case "freeze":
      positive("slow", def.slow);
      if (def.slow > 1) {
        throw new Error(`${owner}'s freeze slow must be at most 1.`);
      }
      positive("durationSec", def.durationSec);
      break;
    case "haste":
      positive("multiplier", def.multiplier);
      positive("durationSec", def.durationSec);
      break;
    case "lightning":
      positive("stallSec", def.stallSec);
      positive("everySec", def.everySec);
      positive("durationSec", def.durationSec);
      // A stall as long as its period never ends, so the fighter would stand still for the whole duration.
      if (def.stallSec >= def.everySec) {
        throw new Error(`${owner}'s lightning stallSec must be shorter than its everySec.`);
      }
      break;
  }
}
