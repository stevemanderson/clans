// Checks for a monster's own hitbox size (Drupal art, REQ-DR-5): the Drupal's is 24 px, other types keep the default 12 px, and the bigger box
// is what walls, contact and the type check use. Pure state only.
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import { CREATURE_SIZE } from "../src/config/creature";
import { TILE_SIZE } from "../src/config/map";
import { WHELP_SIZE } from "../src/config/whelp";
import { hitboxOf, validateEnemyArt } from "../src/state/enemy-types";
import { createCreatureState, creatureHitsObstacle, isInContact, stepCreature } from "../src/state/creature";
import { mapBounds } from "../src/state/movement";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const errorOf = (fn: () => void): string => {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};
const type = (id: string): EnemyType => ENEMY_TYPES.find((t) => t.id === id)!;
const drupal = type("drupal");

check("the Drupal's hitbox is 24 px", hitboxOf(drupal) === 24);
check("a type with no hitbox keeps the default creature size", hitboxOf(type("blob")) === CREATURE_SIZE && hitboxOf(type("brute")) === CREATURE_SIZE);
check("the Drupal's hitbox fits inside its art", hitboxOf(drupal) <= drupal.art!.size);

check("an odd hitbox is refused", errorOf(() => validateEnemyArt({ ...drupal, hitboxPx: 23 })).includes("even"));
check("a zero hitbox is refused", errorOf(() => validateEnemyArt({ ...drupal, hitboxPx: 0 })).includes("hitbox"));
check("a hitbox bigger than the art is refused", errorOf(() => validateEnemyArt({ ...drupal, hitboxPx: 50 })).includes("bigger than"));

// Contact: the Drupal's 24 px box and a whelp's 12 px box touch at 18 px centre to centre, where a 12 px creature needs 12.
const a = { x: 100, y: 100 };
const at = (d: number) => ({ x: 100 + d, y: 100 });
check("a default creature does not touch a whelp 17 px away", !isInContact(a, at(17)));
check("a 24 px creature touches a whelp 17 px away", isInContact(a, at(17), WHELP_SIZE, 24));
check("a 24 px creature does not touch a whelp 18 px away (the edge does not count)", !isInContact(a, at(18), WHELP_SIZE, 24));

// Walls: a one-tile gap blocks a 24 px box but not a 12 px one.
const cols = 12;
const rows = 6;
const blocked = new Set<string>();
for (let c = 0; c < cols; c++) {
  if (c !== 5) {
    blocked.add(`${c},2`);
    blocked.add(`${c},4`);
  }
}
const gap = { x: 5 * TILE_SIZE + TILE_SIZE / 2, y: 3 * TILE_SIZE + TILE_SIZE / 2 };
check("a one-tile corridor lets a 12 px box in", !creatureHitsObstacle(gap, blocked));
check("a one-tile corridor is too narrow for a 24 px box", creatureHitsObstacle(gap, blocked, 24));
check("a tile of clear space around a 24 px box is free", !creatureHitsObstacle({ x: 3 * TILE_SIZE, y: 3 * TILE_SIZE }, new Set(), 24));

// The map edge: a 24 px creature stops 6 px further in than a 12 px one.
const bounds = mapBounds(CREATURE_SIZE / 2, cols, rows);
const env = { bounds, isBlocked: (c: { x: number; y: number }) => creatureHitsObstacle(c, new Set()), blockedTiles: new Set<string>(), pickTarget: () => ({ x: 0, y: bounds.minY }) };
function runLeft(t: EnemyType): number {
  let s = createCreatureState({ x: 60, y: 40 }, t, () => ({ x: 0, y: 40 }));
  for (let i = 0; i < 600; i++) {
    s = stepCreature({ ...s, target: { x: 0, y: 40 }, retargetInSec: 99 }, { x: 999, y: 999 }, 0.05, env).state;
  }
  return s.position.x;
}
const small = runLeft({ ...type("blob") });
const big = runLeft(drupal);
check("a 24 px creature stops 6 px further from the map edge than a 12 px one", Math.abs(big - small - 6) < 0.5, `${small} vs ${big}`);

// Contact in a step: a Drupal beside a whelp hits from 17 px, a blob does not.
function hitsAt(t: EnemyType, d: number): boolean {
  const s = createCreatureState({ x: 100, y: 40 }, t, () => ({ x: 100, y: 40 }));
  return stepCreature({ ...s, mode: "engage", cooldownSec: 0 }, { x: 100 + d, y: 40 }, 0.016, env).hit;
}
check("a Drupal lands a contact hit on a whelp 17 px away", hitsAt(drupal, 17));
check("a blob does not at 17 px", !hitsAt(type("blob"), 17));

console.log(failures === 0 ? "All drupal hitbox checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
