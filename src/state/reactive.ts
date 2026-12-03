// Reactive monster abilities (Monster abilities 01). Pure functions with no Phaser import, so they can be checked without a
// renderer. `rollsEffect` in state/effects.ts is the model: the random is injected, so tests are repeatable.
import {
  COUNTERACT_ATTACK_MULTIPLIER,
  HIT_SOURCES,
  HitSource,
  PRISMATIC_EFFECTS,
  PRISMATIC_KINDS,
  REACTIVE_KINDS,
  REACTIVE_NAMES,
  REACTIVE_TEXT,
  RECOIL_GUARD_SEC,
  RECOIL_GUARD_SHARE,
  ReactiveAbility,
} from "../config/reactive";
import type { EffectDef } from "../config/effects";
import type { EnemyType } from "../config/enemy-types";
import type { CreatureState } from "./creature";
import { stepEffects } from "./effects";

// What a creature's ability asks the scene to do to the attacking whelp. Guarding changes the creature's own state, so it is
// not an action.
export type ReactiveAction =
  | { kind: "counteract"; raw: number }
  | { kind: "prismatic"; effect: EffectDef };

// The state a creature carries for its abilities, beside the rest of CreatureState.
export interface ReactiveState {
  // Seconds of guard left (REQ-MA-5). Zero means not guarding.
  guardSec: number;
  // Seconds left on each ability's cooldown, in the type's table order (REQ-MA-3, REQ-MA-7).
  abilityCooldownSec: readonly number[];
}

export function createReactiveState(type: EnemyType): ReactiveState {
  return { guardSec: 0, abilityCooldownSec: (type.reactive ?? []).map(() => 0) };
}

// Checks one type's abilities at startup (REQ-MA-1). Every error names the type.
export function validateReactive(type: EnemyType): void {
  const list: readonly ReactiveAbility[] = type.reactive ?? [];
  list.forEach((a, i) => {
    const owner = `Enemy type "${type.id}" ability ${i + 1}`;
    if (!REACTIVE_KINDS.includes(a.kind)) {
      throw new Error(`${owner} has an unknown kind "${String(a.kind)}". Use ${REACTIVE_KINDS.map((k) => `"${k}"`).join(", ")}.`);
    }
    if (!Array.isArray(a.triggers) || a.triggers.length === 0 || !a.triggers.every((t) => HIT_SOURCES.includes(t))) {
      throw new Error(`${owner} (${a.kind}) needs a trigger set of ${HIT_SOURCES.map((s) => `"${s}"`).join(", ")}, at least one.`);
    }
    if (!(typeof a.chance === "number" && Number.isFinite(a.chance) && a.chance >= 0 && a.chance <= 1)) {
      throw new Error(`${owner} (${a.kind}) chance must be from 0 to 1.`);
    }
    if (!(typeof a.cooldownSec === "number" && Number.isFinite(a.cooldownSec) && a.cooldownSec >= 0)) {
      throw new Error(`${owner} (${a.kind}) cooldownSec must be 0 or more.`);
    }
    if (a.kind === "counteract" && !(type.attack > 0)) {
      throw new Error(`${owner} (counteract) needs the type's Attack above 0, or it strikes for nothing.`);
    }
    if (a.kind === "prismatic" && !(a.effect !== undefined && PRISMATIC_KINDS.includes(a.effect))) {
      throw new Error(`${owner} (prismatic) needs an effect: ${PRISMATIC_KINDS.map((k) => `"${k}"`).join(", ")}.`);
    }
  });
}

// Moves a creature's guard and ability cooldowns one frame on.
export function stepReactive(c: CreatureState, dtSec: number): CreatureState {
  if (c.guardSec <= 0 && c.abilityCooldownSec.every((s) => s <= 0)) {
    return c;
  }
  return {
    ...c,
    guardSec: Math.max(0, c.guardSec - dtSec),
    abilityCooldownSec: c.abilityCooldownSec.map((s) => Math.max(0, s - dtSec)),
  };
}

// The damage a creature takes from a hit that has passed its Defence, less its guard (REQ-MA-5). Rounded up, so a guarded
// hit that does damage still does at least 1.
export function guardedDamage(c: CreatureState, damage: number): number {
  return c.guardSec > 0 && damage > 0 ? Math.max(1, Math.ceil(damage * (1 - RECOIL_GUARD_SHARE))) : damage;
}

// The raw damage Counteract deals (REQ-MA-4): the creature's Attack, before the whelp's Defence.
export function counteractDamage(type: EnemyType): number {
  return Math.floor(type.attack * COUNTERACT_ATTACK_MULTIPLIER);
}

// Runs the creature's abilities for one landed hit (REQ-MA-2, REQ-MA-3, REQ-MA-7). `attackerUp` says whether the attacking whelp can
// still be hit, and is asked before each ability, so a whelp downed by an earlier one is left alone. `run` carries out an
// action on the attacker. Returns the creature's new state: guard and cooldowns. Nothing happens to a creature that is defeated or
// stalled by lightning. A failed roll does not start the cooldown.
export function reactTo(
  c: CreatureState,
  source: HitSource,
  random: () => number,
  attackerUp: () => boolean,
  run: (action: ReactiveAction) => void,
): CreatureState {
  const list = c.type.reactive ?? [];
  if (list.length === 0 || c.defeated || c.hp <= 0 || stepEffects(c.effects, 0).stalled) {
    return c;
  }
  let guardSec = c.guardSec;
  const cooldowns = [...c.abilityCooldownSec];
  list.forEach((a, i) => {
    if (!a.triggers.includes(source) || (cooldowns[i] ?? 0) > 0) {
      return;
    }
    // Recoil needs no attacker, so only the abilities that hit the whelp wait on it being up.
    if (a.kind !== "recoil" && !attackerUp()) {
      return;
    }
    if (!(random() < a.chance)) {
      return;
    }
    cooldowns[i] = a.cooldownSec;
    switch (a.kind) {
      case "counteract":
        run({ kind: "counteract", raw: counteractDamage(c.type) });
        break;
      case "recoil":
        guardSec = RECOIL_GUARD_SEC;
        break;
      case "prismatic":
        run({ kind: "prismatic", effect: PRISMATIC_EFFECTS[a.effect ?? "poison"] });
        break;
    }
  });
  return { ...c, guardSec, abilityCooldownSec: cooldowns };
}

// The Bestiary's lines for a seen type's abilities (REQ-MA-8): the name and, in one clause, what it does.
export function abilityLines(type: EnemyType): string[] {
  return (type.reactive ?? []).map((a) => {
    const effect = a.kind === "prismatic" && a.effect ? ` (${a.effect})` : "";
    return `${REACTIVE_NAMES[a.kind]}: ${REACTIVE_TEXT[a.kind]}${effect}`;
  });
}
