// Checks for the attack, defeat and respawn rules (PRD 07): cooldown, range, creature HP, the tie rule and respawn tiles.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { TILE_SIZE } from "../src/config/map";
import { TRAINING_GROUND } from "../src/config/trials";
import { findWeapon, rangePx } from "../src/state/weapons";
import { findEnemyType } from "../src/state/enemy-types";
import { TRAINING_GROUND_OBSTACLES } from "../src/config/training-ground";
import { WHELP_START_STATS } from "../src/config/stats";
import { createCreatureState, damageCreature, stepCreature } from "../src/state/creature";
import { createAttackState, frameOutcome, isInAttackRange, nearestLiving, nearestOpenTile, stepAttack } from "../src/state/combat";
import { createBlockedTiles } from "../src/state/obstacles";
import { createWhelpStats, restoreFullHp, takeDamage } from "../src/state/whelpStats";

const BLOB = findEnemyType("blob");

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const FRAME_SEC = 1 / 60;
// The whelp's starting Attack and Max HP (PRD 11). A hit deals the Attack total: the Attack stat plus the weapon's Attack bonus (PRD 17, REQ-68).
// The sword's reach is its Range total in pixels (REQ-69).
const SWORD = findWeapon("sword");
const ATTACK_DAMAGE = WHELP_START_STATS.attack + SWORD.attackBonus;
const SWORD_REACH_PX = rangePx(SWORD.range);
const WHELP_START_MAX_HP = WHELP_START_STATS.maxHp;
const grid = { cols: TRAINING_GROUND.cols, rows: TRAINING_GROUND.rows };
const blockedTiles = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
// The respawn tile: in a Trial, the start tile (Academy and Trials 09, REQ-88).
const gate = TRAINING_GROUND.start;

// Runs the attack for `seconds` of frames with the button held or not, counting the swings. The weapon's cooldown sets the rate.
function swingsFor(seconds: number, held: boolean, cooldownSec: number): number {
  let attack = createAttackState();
  let swings = 0;
  const frames = Math.round(seconds / FRAME_SEC);
  for (let i = 0; i < frames; i++) {
    const step = stepAttack(attack, FRAME_SEC, held, cooldownSec);
    attack = step.attack;
    if (step.swung) swings++;
  }
  return swings;
}

// Attack: a single press swings once, and starts the weapon's cooldown. Whether it hits is decided by reach and aim (REQ-45), not here.
{
  const step = stepAttack(createAttackState(), FRAME_SEC, true, SWORD.cooldownSec);
  check("a press swings", step.swung);
  check("a swing starts the weapon's cooldown", step.attack.cooldownSec === SWORD.cooldownSec);
}

// Attack: nothing happens without the button.
check("no press means no swing", swingsFor(2, false, SWORD.cooldownSec) === 0);

// Attack: holding the button swings at the cooldown rate, not every frame (REQ-20).
{
  const seconds = 3;
  const swings = swingsFor(seconds, true, SWORD.cooldownSec);
  const expected = seconds / SWORD.cooldownSec;
  check("holding attack swings at the cooldown rate", Math.abs(swings - expected) <= 1, `${swings} swings in ${seconds} s, expected about ${expected}`);
}

// Attack: a press during the cooldown is ignored, not queued (PRD 07 edge cases).
{
  // Swing once, then tap during the cooldown and release before it ends. No extra swing should follow.
  const first = stepAttack(createAttackState(), FRAME_SEC, true, SWORD.cooldownSec);
  let attack = first.attack;
  let swings = first.swung ? 1 : 0;
  for (let i = 0; i < 6; i++) {
    const s = stepAttack(attack, FRAME_SEC, i === 2, SWORD.cooldownSec);
    attack = s.attack;
    if (s.swung) swings++;
  }
  // Now wait well past the cooldown with the button released.
  for (let i = 0; i < 120; i++) {
    const s = stepAttack(attack, FRAME_SEC, false, SWORD.cooldownSec);
    attack = s.attack;
    if (s.swung) swings++;
  }
  check("a press during the cooldown is ignored, not queued", swings === 1, `swings ${swings}`);
}

// Attack: range is inclusive at its edge, and measured centre to centre.
{
  const whelp = { x: 100, y: 100 };
  check("a creature at the range edge is in reach", isInAttackRange(whelp, { x: 100 + SWORD_REACH_PX, y: 100 }, SWORD_REACH_PX));
  check("a creature just outside the range is not", !isInAttackRange(whelp, { x: 100 + SWORD_REACH_PX + 0.5, y: 100 }, SWORD_REACH_PX));
}

// REQ-48: changing weapon clears no cooldown. The sword swings, then the bow is held: no swing until the sword cooldown runs out.
{
  const BOW_WEAPON = findWeapon("bow");
  const sword = stepAttack(createAttackState(), FRAME_SEC, true, SWORD.cooldownSec);
  let attack = sword.attack;
  let earlySwing = false;
  const frames = Math.ceil(SWORD.cooldownSec / FRAME_SEC) - 2;
  for (let i = 0; i < frames; i++) {
    const s = stepAttack(attack, FRAME_SEC, true, BOW_WEAPON.cooldownSec);
    attack = s.attack;
    if (s.swung) earlySwing = true;
  }
  check("changing weapon clears no cooldown: bow waits out the sword cooldown", !earlySwing);
}

// REQ-48: each weapon starts its own cooldown when it swings.
{
  const bow = findWeapon("bow");
  const step = stepAttack(createAttackState(), FRAME_SEC, true, bow.cooldownSec);
  check("REQ-48: a bow swing starts the bow cooldown", step.attack.cooldownSec === bow.cooldownSec, `cooldown `);
}

// Creature HP: it is defeated after the expected number of hits, and HP never goes below zero.
{
  const creature = createCreatureState({ x: 0, y: 0 }, BLOB, () => ({ x: 0, y: 0 }));
  check("the creature starts at full HP", creature.hp === BLOB.maxHp && creature.defeated === false, `HP ${creature.hp}`);
  const hitsToDefeat = Math.ceil(BLOB.maxHp / ATTACK_DAMAGE);
  for (let i = 0; i < hitsToDefeat; i++) {
    damageCreature(creature, ATTACK_DAMAGE);
  }
  check("enough hits take the creature to 0 HP", creature.hp === 0, `HP ${creature.hp} after ${hitsToDefeat} hits`);
  damageCreature(creature, ATTACK_DAMAGE);
  check("creature HP stops at zero", creature.hp === 0);
}

// Outcome: whelp and creature at 0 in the same frame, the whelp counts as defeated (PRD 07 edge cases).
check("a tie at 0 HP counts the whelp as defeated", frameOutcome(0, 0) === "whelp-defeated");
check("the whelp at 0 with a creature still alive is a whelp defeat", frameOutcome(0, 3) === "whelp-defeated");
check("the creature at 0 with the whelp alive is a creature defeat", frameOutcome(4, 0) === "creature-defeated");
check("both above 0 is no outcome", frameOutcome(4, 3) === "none");

// Defeated creature: it stays put and never hits, even with the whelp in contact (REQ-21).
{
  const env = { bounds: { minX: 0, minY: 0, maxX: grid.cols * TILE_SIZE, maxY: grid.rows * TILE_SIZE }, isBlocked: () => false, blockedTiles, pickTarget: () => ({ x: 0, y: 0 }) };
  const creature = { ...createCreatureState({ x: 100, y: 100 }, BLOB, env.pickTarget), hp: 0, defeated: true };
  let state = creature;
  let hits = 0;
  for (let i = 0; i < 300; i++) {
    const step = stepCreature(state, { x: 100, y: 100 }, FRAME_SEC, env);
    state = step.state;
    if (step.hit) hits++;
  }
  check("a defeated creature does not move or hit", hits === 0 && state.position.x === 100 && state.position.y === 100, `hits ${hits}`);
}

// Respawn: the whelp returns to full HP.
{
  const stats = createWhelpStats();
  takeDamage(stats, WHELP_START_MAX_HP);
  restoreFullHp(stats);
  check("a respawned whelp has full HP", stats.hp === WHELP_START_MAX_HP, `HP ${stats.hp}`);
}

// Respawn: an open gate is used as it is.
{
  const tile = nearestOpenTile(gate, grid, blockedTiles);
  check("an open gate tile is the respawn tile", tile.col === gate.col && tile.row === gate.row, `(${tile.col}, ${tile.row})`);
}

// Respawn: a blocked gate moves to the nearest free tile, never onto an obstacle.
{
  const blockedGate = new Set(blockedTiles);
  blockedGate.add(`${gate.col},${gate.row}`);
  const tile = nearestOpenTile(gate, grid, blockedGate);
  const distance = Math.abs(tile.col - gate.col) + Math.abs(tile.row - gate.row);
  check("a blocked gate respawns on an adjacent free tile", distance === 1 && !blockedGate.has(`${tile.col},${tile.row}`), `(${tile.col}, ${tile.row})`);
}

// Respawn: from every obstacle, the nearest respawn tile is free.
{
  const everyFree = TRAINING_GROUND_OBSTACLES.every((o) => {
    const tile = nearestOpenTile({ col: o.col, row: o.row }, grid, blockedTiles);
    return !blockedTiles.has(`${tile.col},${tile.row}`);
  });
  check("a respawn from any obstacle tile lands on a free tile", everyFree);
}

// Respawn: a gate outside the map is a startup error, not a silent move.
{
  let message = "";
  try {
    nearestOpenTile({ col: -1, row: 0 }, grid, blockedTiles);
  } catch (e) {
    message = (e as Error).message;
  }
  check("a gate outside the map throws", message.includes("outside"), message);
}

// Several creatures: a swing goes to the nearest living one, and a defeated one is skipped (PRD 08 multiple creatures).
{
  const whelp = { x: 100, y: 100 };
  const near = { position: { x: 110, y: 100 }, defeated: false };
  const far = { position: { x: 160, y: 100 }, defeated: false };
  check("the nearest living creature is the target", nearestLiving(whelp, [far, near]) === 1, `index ${nearestLiving(whelp, [far, near])}`);
  const nearDown = { ...near, defeated: true };
  check("a defeated creature is not targeted", nearestLiving(whelp, [nearDown, far]) === 1, `index ${nearestLiving(whelp, [nearDown, far])}`);
  check("no living creature gives -1", nearestLiving(whelp, [nearDown]) === -1, `index ${nearestLiving(whelp, [nearDown])}`);
}

console.log(failures === 0 ? "All combat checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
