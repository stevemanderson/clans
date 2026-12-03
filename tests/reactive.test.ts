// Checks for reactive monster abilities (Monster abilities 01, REQ-MA-1 to REQ-MA-9): the table checks, the hit sources, the
// gates, each ability, the chain and the Bestiary line. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { readFileSync } from "node:fs";
import { applyEffect, NO_EFFECTS } from "../src/state/effects";
import { lightning } from "../src/config/effects";
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import {
  COUNTERACT_ATTACK_MULTIPLIER,
  PRISMATIC_EFFECTS,
  RECOIL_GUARD_SEC,
  RECOIL_GUARD_SHARE,
  ReactiveAbility,
} from "../src/config/reactive";
import { createCreatureState } from "../src/state/creature";
import { bestiaryLines, UNSEEN_TEXT, validateEnemyTypes } from "../src/state/enemy-types";
import { enemyDamageTaken } from "../src/state/enemy-attack";
import { resistTo, scaleEffect } from "../src/state/armour";
import { counteractDamage, guardedDamage, ReactiveAction, reactTo, stepReactive } from "../src/state/reactive";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function errorOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

const counter: ReactiveAbility = { kind: "counteract", triggers: ["physical", "magic"], chance: 1, cooldownSec: 4 };
const recoil: ReactiveAbility = { kind: "recoil", triggers: ["physical", "magic", "status"], chance: 1, cooldownSec: 6 };
const prism: ReactiveAbility = { kind: "prismatic", triggers: ["physical", "magic"], chance: 1, cooldownSec: 5, effect: "freeze" };

function typeWith(...reactive: ReactiveAbility[]): EnemyType {
  return { ...ENEMY_TYPES[0], id: "t", name: "T", attack: 4, reactive };
}
const make = (...reactive: ReactiveAbility[]) => createCreatureState({ x: 0, y: 0 }, typeWith(...reactive), () => ({ x: 0, y: 0 }));
const always = () => 0;
const never = () => 0.999;
const up = () => true;

function react(c: ReturnType<typeof make>, source: "physical" | "magic" | "status", random = always, attackerUp: () => boolean = up) {
  const actions: ReactiveAction[] = [];
  const state = reactTo(c, source, random, attackerUp, (a) => actions.push(a));
  return { state, actions };
}

// REQ-MA-1: the table checks.
{
  const bad = (a: Partial<ReactiveAbility>): string | null =>
    errorOf(() => validateEnemyTypes([typeWith({ ...counter, ...a } as ReactiveAbility)]));
  check("a valid table passes", errorOf(() => validateEnemyTypes([typeWith(counter, recoil, prism)])) === null);
  check("the shipped table passes", errorOf(() => validateEnemyTypes()) === null);
  check("an unknown kind fails", (bad({ kind: "nope" as never }) ?? "").includes('unknown kind "nope"'));
  check("an empty trigger set fails", (bad({ triggers: [] }) ?? "").includes("trigger set"));
  check("an unknown trigger fails", (bad({ triggers: ["fire" as never] }) ?? "").includes("trigger set"));
  check("a chance above 1 fails", (bad({ chance: 1.5 }) ?? "").includes("chance"));
  check("a negative chance fails", (bad({ chance: -0.1 }) ?? "").includes("chance"));
  check("a negative cooldown fails", (bad({ cooldownSec: -1 }) ?? "").includes("cooldownSec"));
  check("prismatic without an effect fails", (bad({ kind: "prismatic", effect: undefined }) ?? "").includes("needs an effect"));
  check("counteract on an Attack 0 type fails", errorOf(() => validateEnemyTypes([{ ...typeWith(counter), attack: 0 }])) !== null);
  check("the error names the type", (bad({ chance: 2 }) ?? "").includes('"t"'));
}

// REQ-MA-2: a hit reacts only when its source is in the trigger set (the scene tags each call site).
{
  const c = make(counter);
  check("a physical hit reacts", react(c, "physical").actions.length === 1);
  check("a magic hit reacts", react(c, "magic").actions.length === 1);
  check("a status hit does not react to a physical-and-magic ability", react(c, "status").actions.length === 0);
  const src = readFileSync("src/scenes/AcademyScene.ts", "utf8");
  const calls = [...src.matchAll(/this\.hitCreature\([^;]*"(physical|magic)", [^;]*\);/g)].map((m) => m[1]);
  check("every scene hit call carries a source", calls.length === (src.match(/this\.hitCreature\(/g) ?? []).length - 0, `${calls.length} tagged`);
  check("the scene reacts once per hit to effects landing", (src.match(/this\.react\(index, "status", by\)/g) ?? []).length === 1 && src.includes("landedAny"));
  check("the scene tags an effect landing as status", src.includes('this.react(index, "status", by)'));
  check("the scene tags the bolt and the fireball as magic", /hitCreature\(target, damage, "magic"/.test(src) && /hitCreature\(target, live\.damage, "magic"/.test(src));
  check("the scene tags the swing and the projectile as physical", /hitCreature\(target, totals\.attack, "physical"/.test(src) && /hitCreature\(step\.hitIndex, [^)]*"physical"/.test(src));
  check("a sweep takes its skill's source", /skill\.source \?\? "physical"/.test(src));
}

// REQ-MA-3: the gates.
{
  const dead = { ...make(counter), hp: 0 };
  check("a creature the hit defeats does not react", react(dead, "physical").actions.length === 0);
  const defeated = { ...make(counter), defeated: true };
  check("a defeated creature does not react", react(defeated, "physical").actions.length === 0);
  const stalled = { ...make(counter), effects: applyEffect(NO_EFFECTS, lightning(1)) };
  check("a creature stalled by lightning does not react", react(stalled, "physical").actions.length === 0);
  const first = react(make(counter), "physical");
  check("a passed roll starts the cooldown", first.state.abilityCooldownSec[0] === 4);
  check("an ability on cooldown does not run", react(first.state, "physical").actions.length === 0);
  const later = stepReactive(first.state, 4);
  check("it runs again once the cooldown is spent", react(later, "physical").actions.length === 1);
  const zero = react(make({ ...counter, chance: 0 }), "physical", always);
  check("chance 0 never runs", zero.actions.length === 0);
  check("a failed roll does not start the cooldown", zero.state.abilityCooldownSec[0] === 0);
  check("chance 1 always runs", react(make(counter), "physical", never).actions.length === 1);
  const half = make({ ...counter, chance: 0.5 });
  check("a roll below the chance runs", react(half, "physical", () => 0.49).actions.length === 1);
  check("a roll at the chance does not", react(half, "physical", () => 0.5).actions.length === 0);
  const two = react(make(counter), "physical");
  check("a second hit in the frame finds the cooldown running", react(two.state, "physical").actions.length === 0);
}

// REQ-MA-4: Counteract.
{
  const type = typeWith(counter);
  const raw = counteractDamage(type);
  check("counteract strikes for the creature's Attack", raw === 4 * COUNTERACT_ATTACK_MULTIPLIER, `raw ${raw}`);
  check("the whelp takes Attack less Defence", enemyDamageTaken(raw, 1) === 3);
  check("never below 0 damage", enemyDamageTaken(raw, 10) === 0);
  const a = react(make(counter), "physical").actions[0];
  check("the action carries the raw damage and no effect", a.kind === "counteract" && a.raw === raw);
}

// REQ-MA-5: Recoil.
{
  const c = make(recoil);
  check("an unguarded creature takes full damage", guardedDamage(c, 4) === 4);
  const r = react(c, "physical").state;
  check("recoil starts a guard", r.guardSec === RECOIL_GUARD_SEC);
  check("a guard cuts damage", guardedDamage(r, 4) === Math.ceil(4 * (1 - RECOIL_GUARD_SHARE)), `${guardedDamage(r, 4)}`);
  check("a guard never turns a hit into 0 damage", guardedDamage(r, 1) === 1);
  check("a guard leaves a 0 hit at 0", guardedDamage(r, 0) === 0);
  const ticked = stepReactive(r, 2);
  check("the guard counts down", ticked.guardSec === RECOIL_GUARD_SEC - 2);
  check("the guard ends", stepReactive(r, RECOIL_GUARD_SEC + 1).guardSec === 0);
  const again = react({ ...ticked, abilityCooldownSec: [0] }, "status").state;
  check("a second trigger refreshes, not stacks, the guard", again.guardSec === RECOIL_GUARD_SEC);
  check("recoil reacts to a status hit", react(c, "status").state.guardSec === RECOIL_GUARD_SEC);
  check("recoil asks nothing of the attacker", react(c, "physical", always, () => false).state.guardSec === RECOIL_GUARD_SEC);
}

// REQ-MA-6: Prismatic.
{
  const a = react(make(prism), "magic").actions[0];
  check("prismatic puts its type's effect on the attacker", a.kind === "prismatic" && a.effect === PRISMATIC_EFFECTS.freeze);
  const resisted = scaleEffect(PRISMATIC_EFFECTS.freeze, resistTo({ poison: 0, freeze: 0.5, lightning: 0 }, "freeze"));
  check("a resisting whelp takes it cut", resisted !== null && resisted.kind === "freeze" && resisted.durationSec < 5);
  check("a fully resisting whelp takes none", scaleEffect(PRISMATIC_EFFECTS.freeze, 1) === null);
}

// REQ-MA-7: several abilities on one hit.
{
  const c = make(counter, prism, recoil);
  const r = react(c, "physical");
  check("all three run, in table order", r.actions.map((x) => x.kind).join() === "counteract,prismatic" && r.state.guardSec === RECOIL_GUARD_SEC);
  check("each has its own cooldown", r.state.abilityCooldownSec.join() === "4,5,6");
  let calls = 0;
  const stopped = react(c, "physical", always, () => calls++ < 1);
  check("a whelp downed by an earlier ability is not hit again", stopped.actions.length === 1 && stopped.actions[0].kind === "counteract");
}

// REQ-MA-8: the Bestiary.
{
  const t = typeWith(counter, prism);
  const seen = bestiaryLines([t], new Set(["t"])).join("\n");
  check("a seen type lists its abilities with what they do", seen.includes("Counteract: strikes back") && seen.includes("Prismatic: puts a status effect"));
  const unseen = bestiaryLines([t], new Set()).join("\n");
  check("an unseen type hides them", !unseen.includes("Counteract") && unseen.includes(`Abilities       ${UNSEEN_TEXT}`));
  check("a type with none reads None", bestiaryLines([ENEMY_TYPES[0]], new Set(["blob"])).some((l) => l.includes("Abilities") && l.endsWith("None")));
}

// REQ-MA-9: no ability number outside the config.
{
  const src = readFileSync("src/state/reactive.ts", "utf8");
  check("the module holds no ability number", !/\b(0\.5|RECOIL_GUARD_SEC\s*=|3)\b/.test(src.replace(/\/\/.*$/gm, "").replace(/\[[^\]]*\]/g, "")));
}

console.log(failures === 0 ? "All reactive ability checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
