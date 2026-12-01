// Checks for armed enemies (Status effects 02): the weapon check, the attack decision, the damage sum and Defence, enemy
// projectiles hitting whelps only, the Bestiary weapon row and the HUD effect icons. Run with `npm test`. Pure state only.
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import { TILE_SIZE } from "../src/config/map";
import { createCreatureState, CreatureState } from "../src/state/creature";
import { enemyAttack, enemyDamageTaken, enemyHitDamage } from "../src/state/enemy-attack";
import { bestiaryLines, enemyWeapon, findEnemyType, UNSEEN_TEXT, validateEnemyTypes } from "../src/state/enemy-types";
import { applyEffect, NO_EFFECTS } from "../src/state/effects";
import { freeze } from "../src/config/effects";
import { hudModel } from "../src/state/hud";
import { createProjectile, stepProjectile } from "../src/state/projectile";
import { findWeapon, rangePx } from "../src/state/weapons";
import { createWhelpStats } from "../src/state/whelpStats";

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

const BLOB = findEnemyType("blob");
const BRUTE = findEnemyType("brute");
const PIKE = findWeapon("pike");
const BOW = findWeapon("bow");
const NO_WALLS: ReadonlySet<string> = new Set();

function creatureAt(x: number, y: number, type: EnemyType = BRUTE): CreatureState {
  return createCreatureState({ x, y }, type, () => ({ x, y }));
}

// REQ-116: the weapon is an item that is a weapon, and every error names the type.
{
  check("the shipped enemy table passes", !throwsWith(() => validateEnemyTypes(), ""));
  check("the brute wields a pike", enemyWeapon(BRUTE)?.id === "pike");
  check("the blob is unarmed", enemyWeapon(BLOB) === null);
  const withWeapon = (weapon: string): EnemyType[] => [{ ...BLOB, weapon }];
  check("an unknown item fails and names the type", throwsWith(() => validateEnemyTypes(withWeapon("laser")), `Enemy type "blob"`));
  check("a scale fails because it is not a weapon", throwsWith(() => validateEnemyTypes(withWeapon("whelp-scale")), "not a weapon"));
  check("a missing Attack fails", throwsWith(() => validateEnemyTypes([{ ...BLOB, attack: NaN }]), "Attack"));
  check("the blob's Attack is its contact damage, the brute's is 3", BLOB.attack === 1 && BRUTE.attack === 3);
}

// REQ-117: the damage is the enemy's Attack plus the weapon's bonus, less the whelp's Defence, never below zero.
{
  check("the brute's pike hit is 3 + 4", enemyHitDamage(BRUTE, PIKE) === 7);
  check("Defence 2 takes 7 down to 5", enemyDamageTaken(7, 2) === 5);
  check("Defence above the hit takes it to 0", enemyDamageTaken(3, 10) === 0);
}

// REQ-117: an armed enemy attacks a whelp within its weapon's Range when its cooldown has run out, then waits the cooldown.
{
  const c = creatureAt(100, 100);
  const inRange = { x: 100 + rangePx(PIKE.range) - 1, y: 100 };
  const outOfRange = { x: 100 + rangePx(PIKE.range) + 1, y: 100 };
  const first = enemyAttack(c, inRange, PIKE, 1 / 60, NO_WALLS);
  check("the pike swings at a whelp within 6 tiles", first.attacked && rangePx(PIKE.range) === 6 * TILE_SIZE);
  check("the swing starts the weapon's cooldown", first.attackCooldownSec === PIKE.cooldownSec);
  const waiting = enemyAttack({ ...c, attackCooldownSec: first.attackCooldownSec }, inRange, PIKE, 0.1, NO_WALLS);
  check("no second swing during the cooldown", !waiting.attacked && Math.abs(waiting.attackCooldownSec - (PIKE.cooldownSec - 0.1)) < 1e-9);
  const ready = enemyAttack({ ...c, attackCooldownSec: 0.05 }, inRange, PIKE, 0.1, NO_WALLS);
  check("it swings again once the cooldown runs out", ready.attacked);
  check("no swing past its Range", !enemyAttack(c, outOfRange, PIKE, 1 / 60, NO_WALLS).attacked);
  check("a stalled enemy does not attack", !enemyAttack(c, inRange, PIKE, 1 / 60, NO_WALLS, true).attacked);
  check("a defeated enemy does not attack", !enemyAttack({ ...c, defeated: true }, inRange, PIKE, 1 / 60, NO_WALLS).attacked);
  // A wall tile between them, at tile (7, 6): x 112-128, y 96-112.
  const wall = new Set(["7,6"]);
  check("a wall between them blocks the attack", !enemyAttack(c, inRange, PIKE, 1 / 60, wall).attacked);
  check("a new creature's attack cooldown is 0", c.attackCooldownSec === 0);
}

// REQ-117, out of scope: an enemy projectile hits whelps, stops at a wall, and passes a down whelp.
{
  const shot = createProjectile({ x: 0, y: 8 }, { x: 1, y: 0 }, BOW, 4, 200, "enemy");
  check("an enemy shot is on the enemy side", shot.side === "enemy");
  const whelps = [{ position: { x: 20, y: 8 }, defeated: false }];
  const hit = stepProjectile(shot, 1, NO_WALLS, whelps, 1000, 1000);
  check("an enemy shot hits the whelp in its path", hit.hitIndex === 0 && hit.state === null);
  const downed = stepProjectile(shot, 0.2, NO_WALLS, [{ position: { x: 20, y: 8 }, defeated: true }], 1000, 1000);
  check("it flies past a down whelp", downed.hitIndex === -1 && downed.state !== null);
  // The wall tile (1, 0) spans x 16 to 32; the whelp stands beyond it at x 48.
  const walled = stepProjectile(shot, 1, new Set(["1,0"]), [{ position: { x: 48, y: 8 }, defeated: false }], 1000, 1000);
  check("it stops at a wall before the whelp", walled.hitIndex === -1 && walled.state === null);
  check("a whelp's shot is on the whelp side by default", createProjectile({ x: 0, y: 0 }, { x: 1, y: 0 }, BOW, 1, 10).side === "whelp");
}

// REQ-119: the Bestiary shows a seen type's weapon, None when unarmed, and ??? when unseen.
{
  const seen = new Set(ENEMY_TYPES.map((t) => t.id));
  const lines = bestiaryLines(ENEMY_TYPES, seen);
  check("the brute's entry shows its pike", lines.some((l) => l.trim().startsWith("Weapon") && l.endsWith("Pike")), lines.join(" | "));
  check("an armed type's contact damage reads None", lines.some((l) => l.trim().startsWith("Contact damage") && l.endsWith("None")));
  check("the blob's entry shows None", lines.some((l) => l.trim().startsWith("Weapon") && l.endsWith("None")));
  const unseen = bestiaryLines(ENEMY_TYPES, new Set());
  check("an unseen type's weapon is ???", unseen.filter((l) => l.trim().startsWith("Weapon")).every((l) => l.endsWith(UNSEEN_TEXT)));
}

// REQ-118: the HUD lists each effect on the whelp, in a fixed order, for its icons.
{
  const stats = createWhelpStats();
  check("no effects, no icons", hudModel(stats).effects.length === 0);
  const fx = applyEffect(applyEffect(NO_EFFECTS, freeze(1)), { kind: "poison", chance: 1, ticks: [1], intervalSec: 1 });
  check("a frozen, poisoned whelp shows poison then freeze", hudModel(stats, false, false, fx).effects.join() === "poison,freeze");
}

console.log(failures === 0 ? "All enemy attack checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
