// Checks for the aim rules (PRD 13): the default facing, mouse and stick aim, the aim cone and the nearest-in-aim pick.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { AIM_CONE_HALF_ANGLE_DEG } from "../src/config/combat";
import { createAimState, inAimCone, nearestCreatureDir, nearestInAim, stepAim, stepAutoAim } from "../src/state/aim";
import { findWeapon, rangePx } from "../src/state/weapons";
import { Vec2 } from "../src/state/movement";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const NONE: Vec2 = { x: 0, y: 0 };
const RIGHT: Vec2 = { x: 1, y: 0 };
const LEFT: Vec2 = { x: -1, y: 0 };
const UP: Vec2 = { x: 0, y: -1 };
const DOWN: Vec2 = { x: 0, y: 1 };
const WHELP: Vec2 = { x: 100, y: 100 };
// The sword is the melee weapon the aim picks for (PRD 14, REQ-45).
const SWORD_REACH_PX = rangePx(findWeapon("sword").range);

function at(angleDeg: number, dist = 10): Vec2 {
  const r = (angleDeg * Math.PI) / 180;
  return { x: WHELP.x + Math.cos(r) * dist, y: WHELP.y + Math.sin(r) * dist };
}

// 0 degrees is +x (right); 90 is +y (down on screen).
const near = (a: Vec2, b: Vec2): boolean => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;

// REQ-43: no aim input yet means facing down, and movement sets the aim until an aim input does.
{
  const start = createAimState();
  check("REQ-43: starts facing down", near(start.dir, DOWN) && !start.aimed);
  const held = stepAim(start, null, null, NONE);
  check("REQ-43: attack with no input stays down", near(held.dir, DOWN));
  const moved = stepAim(start, null, null, RIGHT);
  check("REQ-43: moving right before any aim sets the aim right", near(moved.dir, RIGHT) && !moved.aimed);
  const aimedLeft = stepAim(moved, LEFT, null, UP);
  const afterMove = stepAim(aimedLeft, null, null, DOWN);
  check("REQ-43: once aimed, movement no longer changes the aim", near(afterMove.dir, LEFT) && afterMove.aimed);
}

// REQ-40: a mouse aim sets the direction on the frame it arrives; a still pointer (null) holds it.
{
  const aimed = stepAim(createAimState(), null, UP, NONE);
  check("REQ-40: mouse aim up sets the aim up", near(aimed.dir, UP) && aimed.aimed);
  const held = stepAim(aimed, null, null, NONE);
  check("REQ-40: no mouse input holds the aim", near(held.dir, UP));
}

// REQ-41: a stick aim sets the direction; released, it holds. The stick wins over the mouse on the same frame.
{
  const left = stepAim(createAimState(), LEFT, null, NONE);
  check("REQ-41: stick pushed left sets the aim left", near(left.dir, LEFT));
  const released = stepAim(left, null, null, NONE);
  check("REQ-41: stick released keeps the aim left", near(released.dir, LEFT));
  const both = stepAim(createAimState(), RIGHT, UP, NONE);
  check("REQ-41: stick beats mouse on the same frame", near(both.dir, RIGHT));
}

// REQ-42 and its edge cases: the cone is centred on the aim, its half-angle is the config value, and the edge on the line counts.
{
  const half = AIM_CONE_HALF_ANGLE_DEG;
  check("REQ-42: a creature straight ahead is inside", inAimCone(RIGHT, WHELP, at(0)));
  check("REQ-42: a creature just inside the half-angle is inside", inAimCone(RIGHT, WHELP, at(half - 1)));
  check("REQ-42: a creature just outside the half-angle is outside", !inAimCone(RIGHT, WHELP, at(half + 1)));
  check("REQ-42: a creature behind the aim is outside", !inAimCone(RIGHT, WHELP, at(180)));
  check("REQ-42: a creature on the aim line counts (edge case)", inAimCone(UP, WHELP, { x: WHELP.x, y: WHELP.y - 30 }));
  check("REQ-42: a creature on the whelp's centre counts as inside", inAimCone(RIGHT, WHELP, WHELP));
  check("REQ-42: cone half-angle comes from config", half === 45, `half-angle ${half}`);
}

// REQ-42 acceptance: two creatures, one in front and one behind, both in reach. Aim picks the one aimed at.
{
  const front = at(0, 15);
  const behind = at(180, 10);
  const creatures = [{ position: behind, defeated: false }, { position: front, defeated: false }];
  check("REQ-42: aimed right, only the creature in front is hit", nearestInAim(WHELP, RIGHT, creatures, SWORD_REACH_PX) === 1);
  check("REQ-42: aimed left, only the creature behind is hit", nearestInAim(WHELP, LEFT, creatures, SWORD_REACH_PX) === 0);
}

// Nearest among the ones in cone and reach; out-of-cone and out-of-reach creatures never win; defeated ones are skipped.
{
  const inConeFar = at(0, 20);
  const inConeNear = at(20, 8);
  const outOfCone = at(90, 3);
  const outOfReach = at(0, 40);
  const list = [{ position: inConeFar, defeated: false }, { position: inConeNear, defeated: false }, { position: outOfCone, defeated: false }];
  check("nearest in aim: picks the closer of two in cone", nearestInAim(WHELP, RIGHT, list, SWORD_REACH_PX) === 1);
  check("nearest in aim: a closer creature outside the cone is ignored", nearestInAim(WHELP, RIGHT, [{ position: outOfCone, defeated: false }], SWORD_REACH_PX) === -1);
  check("nearest in aim: a creature out of reach is ignored", nearestInAim(WHELP, RIGHT, [{ position: outOfReach, defeated: false }], SWORD_REACH_PX) === -1);
  const withDefeated = [{ position: inConeNear, defeated: true }, { position: inConeFar, defeated: false }];
  check("nearest in aim: defeated creatures are not targeted", nearestInAim(WHELP, RIGHT, withDefeated, SWORD_REACH_PX) === 1);
  check("nearest in aim: no creature gives -1", nearestInAim(WHELP, RIGHT, [], SWORD_REACH_PX) === -1);
}

// touch-one-button-combat REQ-2 to REQ-4, REQ-9: the automatic aim, with plain vectors and no device.
{
  const start = createAimState();
  const reach = 60;
  const upRight = { x: 1 / Math.SQRT2, y: -1 / Math.SQRT2 };
  const creature = (dist: number, angleDeg: number, defeated = false) => ({ position: at(angleDeg, dist), defeated });

  const moved = stepAutoAim(start, null, null, RIGHT);
  check("REQ-2: moving right with nothing close sets the aim right", near(moved.dir, RIGHT));
  const let_go = stepAutoAim(moved, null, null, NONE);
  check("REQ-2: letting go leaves the aim where it was", near(let_go.dir, RIGHT));
  const turned = stepAutoAim(moved, null, null, UP);
  check("REQ-2: moving again turns the aim even after a manual aim", near(turned.dir, UP));

  const target = nearestCreatureDir(WHELP, [creature(30, -45)], reach);
  check("REQ-3: a creature in reach gives the direction to it", target !== null && near(target, upRight));
  check("REQ-3: a creature beyond reach gives none", nearestCreatureDir(WHELP, [creature(80, -45)], reach) === null);
  check("REQ-3: a defeated creature is ignored", nearestCreatureDir(WHELP, [creature(30, -45, true)], reach) === null);
  const nearer = nearestCreatureDir(WHELP, [creature(50, 180), creature(20, 0)], reach);
  check("REQ-3: the nearest of two wins", nearer !== null && near(nearer, RIGHT));
  const tie = nearestCreatureDir(WHELP, [creature(30, 90), creature(30, 270)], reach);
  check("REQ-3: a tie goes to the first in the list", tie !== null && near(tie, DOWN));
  check("REQ-3: a creature on the whelp's centre gives none", nearestCreatureDir(WHELP, [{ position: { ...WHELP }, defeated: false }], reach) === null);
  const toCreature = stepAutoAim(moved, null, upRight, LEFT);
  check("REQ-3: the creature beats the way the whelp moves", near(toCreature.dir, upRight) && !toCreature.aimed);
  check("REQ-3: no creature and no move holds the aim", stepAutoAim(toCreature, null, null, NONE) === toCreature);

  const dragged = stepAutoAim(toCreature, DOWN, upRight, LEFT);
  check("REQ-4: a manual aim beats a close creature and the move", near(dragged.dir, DOWN) && dragged.aimed);
  const back = stepAutoAim(dragged, null, upRight, NONE);
  check("REQ-4: back inside the dead zone hands the aim to the creature", near(back.dir, upRight));
}

console.log(failures === 0 ? "\nAll aim checks passed." : `\n${failures} aim check(s) FAILED.`);
if (failures > 0) process.exitCode = 1;
