// Checks for status effects (Status effects 01): each kind's timing, a restart, two at once, the roll, the colours, the
// table checks, and what freeze and lightning do to a creature's step. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { EFFECT_COLOR_CYCLE_SEC, EFFECT_COLORS, EffectDef, freeze, lightning, poison } from "../src/config/effects";
import { WEAPONS, WeaponDef } from "../src/config/weapons";
import { createCreatureState, CreatureEnv, stepCreature } from "../src/state/creature";
import { ActiveEffects, applyEffect, effectColor, effectText, NO_EFFECTS, rollsEffect, stepEffects } from "../src/state/effects";
import { findEnemyType } from "../src/state/enemy-types";
import { mapBounds, Vec2 } from "../src/state/movement";
import { validateWeapons } from "../src/state/weapons";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function throwsWith(fn: () => void, text: string): boolean {
  try {
    fn();
    return false;
  } catch (e) {
    return (e as Error).message.includes(text);
  }
}

const FRAME = 1 / 60;

// Steps effects for `sec` seconds in frames and returns the total poison damage and the final effects.
function run(effects: ActiveEffects, sec: number): { damage: number; effects: ActiveEffects } {
  let damage = 0;
  let fx = effects;
  for (let t = 0; t < sec - 1e-9; t += FRAME) {
    const step = stepEffects(fx, FRAME);
    damage += step.poisonDamage;
    fx = step.effects;
  }
  return { damage, effects: fx };
}

// REQ-111: poison deals 5 on the hit, 2 at 3 seconds and 1 at 6, then nothing, and then it is gone.
{
  const poisoned = applyEffect(NO_EFFECTS, poison(1));
  const first = stepEffects(poisoned, 0);
  check("poison's first tick lands on the hit", first.poisonDamage === 5, `${first.poisonDamage}`);
  const toThree = run(first.effects, 2.9);
  check("no more poison before 3 seconds", toThree.damage === 0, `${toThree.damage}`);
  const atThree = run(toThree.effects, 0.2);
  check("2 poison at 3 seconds", atThree.damage === 2, `${atThree.damage}`);
  const atSix = run(atThree.effects, 3);
  check("1 poison at 6 seconds", atSix.damage === 1, `${atSix.damage}`);
  check("poison is gone after its last tick", atSix.effects.poison === undefined);
  check("nothing after that", stepEffects(atSix.effects, 10).poisonDamage === 0);
  check("a long frame lands every tick due", stepEffects(poisoned, 10).poisonDamage === 8);
}

// REQ-112: freeze halves speed for 5 seconds, then speed is back to full.
{
  const frozen = applyEffect(NO_EFFECTS, freeze(1));
  check("frozen speed factor is 0.5", stepEffects(frozen, FRAME).speedFactor === 0.5);
  const mid = run(frozen, 4.9);
  check("still slowed at 4.9 seconds", stepEffects(mid.effects, FRAME).speedFactor === 0.5);
  const after = run(frozen, 5.05);
  check("full speed after 5 seconds", stepEffects(after.effects, FRAME).speedFactor === 1 && after.effects.freeze === undefined);
}

// REQ-113: lightning stalls for 1 second at 0, 5 and 10 seconds, and is gone at 15.
{
  const struck = applyEffect(NO_EFFECTS, lightning(1));
  const stalledAt = (sec: number): boolean => stepEffects(run(struck, sec).effects, FRAME).stalled;
  check("stalled on the hit", stepEffects(struck, FRAME).stalled);
  check("stalled at 0.5 seconds", stalledAt(0.5));
  check("free at 1.5 seconds", !stalledAt(1.5));
  check("stalled at 5.5 seconds", stalledAt(5.5));
  check("free at 7 seconds", !stalledAt(7));
  check("stalled at 10.5 seconds", stalledAt(10.5));
  check("free at 12 seconds", !stalledAt(12));
  check("lightning is gone at 15 seconds", run(struck, 15.05).effects.lightning === undefined);
}

// REQ-114: a second poison starts its ticks again, a second freeze resets its time and never doubles the slow, and two
// different effects run at once.
{
  const poisoned = applyEffect(NO_EFFECTS, poison(1));
  const fourIn = run(poisoned, 4);
  check("5 and 2 landed in the first 4 seconds", fourIn.damage === 7, `${fourIn.damage}`);
  const again = applyEffect(fourIn.effects, poison(1));
  check("re-poisoned, the next tick is 5", stepEffects(again, 0).poisonDamage === 5);

  const frozen = run(applyEffect(NO_EFFECTS, freeze(1)), 4).effects;
  const refrozen = applyEffect(frozen, freeze(1));
  check("a second freeze resets the 5 seconds", refrozen.freeze?.leftSec === 5);
  check("freeze never stacks past one slow", stepEffects(refrozen, FRAME).speedFactor === 0.5);

  const both = applyEffect(applyEffect(NO_EFFECTS, freeze(1)), poison(1));
  const step = stepEffects(both, FRAME);
  check("freeze and poison run together", step.speedFactor === 0.5 && step.poisonDamage === 5);
  check("both are still running", step.effects.freeze !== undefined && step.effects.poison !== undefined);
}

// Frozen and stalled: no movement during the stall, half speed between stalls.
{
  const fx = applyEffect(applyEffect(NO_EFFECTS, freeze(1, { durationSec: 20 })), lightning(1));
  const inStall = stepEffects(fx, FRAME);
  check("frozen and stalled is stalled", inStall.stalled && inStall.speedFactor === 0.5);
  const between = stepEffects(run(fx, 2).effects, FRAME);
  check("between stalls it is only slowed", !between.stalled && between.speedFactor === 0.5);
}

// REQ-110: the chance is rolled per hit with an injected random.
{
  check("chance 1 always applies", rollsEffect(poison(1), () => 0.999));
  check("chance 0 never applies", !rollsEffect(poison(0), () => 0));
  check("chance 0.25 applies on a low roll", rollsEffect(poison(0.25), () => 0.2));
  check("chance 0.25 misses on a high roll", !rollsEffect(poison(0.25), () => 0.3));
}

// REQ-110: the weapon table carries the placeholder effects and passes its check; a bad effect fails and names the weapon.
{
  const kinds = WEAPONS.map((w) => `${w.id}:${w.effect?.kind}`).join(",");
  check("sword poisons, bow strikes lightning, pike freezes", kinds === "sword:poison,bow:lightning,pike:freeze", kinds);
  check("the shipped weapon table passes", !throwsWith(() => validateWeapons(), ""));
  const withEffect = (effect: EffectDef): WeaponDef[] => [{ ...WEAPONS[0], effect }];
  check(
    "an unknown effect kind fails and names the weapon",
    throwsWith(() => validateWeapons(withEffect({ ...poison(1), kind: "acid" } as unknown as EffectDef)), `Weapon Sword`),
  );
  check("a chance above 1 fails", throwsWith(() => validateWeapons(withEffect(poison(1.5))), "chance"));
  check("a negative chance fails", throwsWith(() => validateWeapons(withEffect(freeze(-0.1))), "chance"));
  check("a zero duration fails", throwsWith(() => validateWeapons(withEffect(freeze(1, { durationSec: 0 }))), "durationSec"));
  check("a zero poison tick fails", throwsWith(() => validateWeapons(withEffect(poison(1, { ticks: [5, 0] }))), "tick 2"));
  check("a stall as long as its period fails", throwsWith(() => validateWeapons(withEffect(lightning(1, { stallSec: 5 }))), "stallSec"));
  check("no poison ticks fails", throwsWith(() => validateWeapons(withEffect(poison(1, { ticks: [] }))), "at least one tick"));
  check("the effect line reads Poison 100%", effectText(poison(1)) === "Poison 100%", effectText(poison(1)));
}

// REQ-115: each effect's colour, and two effects cycle between theirs.
{
  check("no effect, no colour", effectColor(NO_EFFECTS, 0) === null);
  check("poison is green", effectColor(applyEffect(NO_EFFECTS, poison(1)), 0) === EFFECT_COLORS.poison);
  check("freeze is blue", effectColor(applyEffect(NO_EFFECTS, freeze(1)), 0) === EFFECT_COLORS.freeze);
  check("lightning is yellow", effectColor(applyEffect(NO_EFFECTS, lightning(1)), 0) === EFFECT_COLORS.lightning);
  const two = applyEffect(applyEffect(NO_EFFECTS, lightning(1)), poison(1));
  const a = effectColor(two, 0);
  const b = effectColor(two, EFFECT_COLOR_CYCLE_SEC);
  check("two effects cycle between their colours", a === EFFECT_COLORS.poison && b === EFFECT_COLORS.lightning);
}

// REQ-112, REQ-113 in a creature's step: frozen chases at half speed, stalled stands still and lands no contact hit.
{
  const blob = findEnemyType("blob");
  const env: CreatureEnv = {
    bounds: mapBounds(6, 100, 100),
    isBlocked: () => false,
    blockedTiles: new Set(),
    pickTarget: () => ({ x: 0, y: 0 }),
  };
  const start: Vec2 = { x: 400, y: 400 };
  const whelp: Vec2 = { x: 430, y: 400 };
  const c = createCreatureState(start, blob, env.pickTarget);
  const dt = 0.1;
  const full = stepCreature(c, whelp, dt, env).state.position.x - start.x;
  const slowed = stepCreature(c, whelp, dt, env, { speedFactor: 0.5, stalled: false }).state.position.x - start.x;
  check("a frozen creature chases at half speed", Math.abs(slowed - full / 2) < 1e-6, `${full} vs ${slowed}`);
  const stalled = stepCreature(c, whelp, dt, env, { speedFactor: 1, stalled: true }).state;
  check("a stalled creature does not move", stalled.position.x === start.x && stalled.position.y === start.y);
  const touching = { ...c, position: { x: whelp.x, y: whelp.y } };
  check("a touching creature hits normally", stepCreature(touching, whelp, dt, env).hit);
  check("a stalled creature lands no contact hit", !stepCreature(touching, whelp, dt, env, { speedFactor: 1, stalled: true }).hit);
  check("a new creature has no effects", Object.keys(c.effects).length === 0);
}

console.log(failures === 0 ? "All effect checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
