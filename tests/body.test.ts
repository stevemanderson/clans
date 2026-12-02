// Checks for lingering bodies (Raise Dead 01): the config check, one body per defeat, the time running out, the fade, and that
// a body leaves the creature it came from alone. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { BODY_FADE_SEC, BODY_LIFETIME_SEC } from "../src/config/body";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { createCreatureState, damageCreature } from "../src/state/creature";
import { bodyOnDefeat, bodyOpacity, createBody, stepBodies, validateBodyConfig } from "../src/state/body";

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

const BLOB = ENEMY_TYPES[0];
const BRUTE = ENEMY_TYPES[1];
const fresh = (type = BLOB) => createCreatureState({ x: 40, y: 50 }, type, () => ({ x: 0, y: 0 }));

// REQ-163: the config passes its check, and a bad time fails.
{
  check("the shipped body config passes its check", !throwsWith(() => validateBodyConfig(), ""));
  check("the shipped lifetime is above its fade", BODY_LIFETIME_SEC > BODY_FADE_SEC && BODY_FADE_SEC > 0);
  check("a lifetime of zero fails", throwsWith(() => validateBodyConfig(0, 0), "lifetime must be above zero"));
  check("a negative lifetime fails", throwsWith(() => validateBodyConfig(-1, 0), "lifetime"));
  check("a lifetime that is not a number fails", throwsWith(() => validateBodyConfig(NaN, 1), "lifetime"));
  check("a negative fade fails", throwsWith(() => validateBodyConfig(5, -1), "fade"));
  check("a fade longer than the lifetime fails", throwsWith(() => validateBodyConfig(5, 6), "fade"));
  check("a fade of zero is allowed", !throwsWith(() => validateBodyConfig(5, 0), ""));
}

// REQ-162, REQ-168: a defeat leaves one body, at the creature's place, holding its type.
{
  const c = fresh();
  check("a creature that is up leaves no body", bodyOnDefeat(c) === null);
  damageCreature(c, BLOB.maxHp - 1);
  check("a creature still above zero HP leaves no body", bodyOnDefeat(c) === null);
  damageCreature(c, 1);
  const body = bodyOnDefeat(c);
  check("a creature at zero HP leaves a body", body !== null);
  check("the body is at the creature's position", body?.position.x === 40 && body?.position.y === 50);
  check("the body holds the creature's type", body?.type.id === "blob");
  check("the body starts with its whole lifetime", body?.leftSec === BODY_LIFETIME_SEC);
  check("making the body leaves the creature as it was", c.hp === 0 && !c.defeated && c.position.x === 40);
  c.defeated = true;
  check("a creature already defeated leaves no second body", bodyOnDefeat(c) === null);
  check("a brute leaves a brute body", bodyOnDefeat({ ...fresh(BRUTE), hp: 0 })?.type.id === "brute");
  const moved = { x: 7, y: 9 };
  const b = createBody(BLOB, moved);
  moved.x = 99;
  check("a body keeps its own copy of the position", b.position.x === 7);
}

// REQ-163: the time counts down and the body goes when it runs out.
{
  const bodies = [createBody(BLOB, { x: 0, y: 0 }, 2), createBody(BLOB, { x: 5, y: 5 }, 1)];
  const a = stepBodies(bodies, 0.5);
  check("every body's time counts down", a.length === 2 && a[0].leftSec === 1.5 && a[1].leftSec === 0.5);
  check("the input is not changed", bodies[0].leftSec === 2);
  const b = stepBodies(a, 0.5);
  check("a body whose time reaches zero is removed", b.length === 1 && b[0].position.x === 0, `${b.length}`);
  check("a body stays until its time is used up", stepBodies([createBody(BLOB, { x: 0, y: 0 }, 1)], 0.99).length === 1);
  check("no bodies stay none", stepBodies([], 1).length === 0);
  check("two bodies on one spot keep their own times", stepBodies([createBody(BLOB, { x: 1, y: 1 }, 1), createBody(BLOB, { x: 1, y: 1 }, 3)], 2).length === 1);
  let list = [createBody(BLOB, { x: 0, y: 0 })];
  let frames = 0;
  while (list.length > 0 && frames < 10000) {
    list = stepBodies(list, 1 / 60);
    frames++;
  }
  check("a body lasts about its lifetime in frames", Math.abs(frames / 60 - BODY_LIFETIME_SEC) < 0.05, `${frames / 60}`);
}

// REQ-164: fully solid, then fading over the last seconds.
{
  check("a new body is fully solid", bodyOpacity({ leftSec: BODY_LIFETIME_SEC }) === 1);
  check("a body is solid until the fade starts", bodyOpacity({ leftSec: BODY_FADE_SEC }) === 1);
  check("a body halfway through its fade is half solid", bodyOpacity({ leftSec: BODY_FADE_SEC / 2 }) === 0.5);
  check("a body at the end of its time is clear", bodyOpacity({ leftSec: 0 }) === 0);
  check("a body past its time never goes below zero", bodyOpacity({ leftSec: -1 }) === 0);
  check("with no fade a body is solid to the end", bodyOpacity({ leftSec: 0.1 }, 0) === 1);
}

console.log(failures === 0 ? "All body checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
