// Checks for the minion rules (Raise Dead 03): the ring's centre, which bodies rise and in what order, a minion's HP and damage, its
// target and movement, its attack and its time. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { CREATURE_CONTACT_COOLDOWN_SEC, CREATURE_SIZE } from "../src/config/creature";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { TILE_SIZE } from "../src/config/map";
import { MINION_FADE_SEC, MINION_FOLLOW_TILES, MINION_SIGHT_TILES } from "../src/config/minion";
import { createBody } from "../src/state/body";
import { bodyOpacity } from "../src/state/body";
import { chooseCreatureTarget, createMinion, damageMinion, minionDefeated, MinionEnv, MinionState, minionHitDamage, nearestTarget, raisedBodies, raiseCentre, stepMinion, summonedTypes } from "../src/state/minion";
import { createProjectile, stepProjectile } from "../src/state/projectile";
import { findWeapon } from "../src/state/weapons";
import { mapBounds } from "../src/state/movement";
import { createBlockedTiles, segmentHitsBlockedTile } from "../src/state/obstacles";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const BLOB = ENEMY_TYPES[0];
const BRUTE = ENEMY_TYPES[1];
const DT = 1 / 60;
const OPEN: MinionEnv = { bounds: mapBounds(CREATURE_SIZE / 2, 40, 40), isBlocked: () => false, blockedTiles: new Set() };
const at = (x: number, y: number, defeated = false) => ({ position: { x, y }, defeated });

// REQ-176: the ring's centre is ahead of the whelp along the aim.
{
  const c = raiseCentre({ x: 100, y: 100 }, { x: 0, y: -1 }, 64);
  check("the centre is the distance ahead along the aim", c.x === 100 && c.y === 36);
  const d = raiseCentre({ x: 0, y: 0 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, 10);
  check("a diagonal aim is the same distance", Math.abs(Math.hypot(d.x, d.y) - 10) < 1e-9);
}

// REQ-178: which bodies rise, nearest the centre first, within the most raised and the free places.
{
  const centre = { x: 200, y: 200 };
  const r = 48;
  const bodies = [at(200 + r, 200), at(200, 200), at(200 + 10, 200), at(200 + r + 1, 200), at(200 - 20, 200), at(200, 200 - 30)];
  check("every body within the radius is a candidate, the edge included", raisedBodies(centre, bodies, r, 10, 10).sort().join() === "0,1,2,4,5", raisedBodies(centre, bodies, r, 10, 10).join());
  check("the nearest to the centre rise first", raisedBodies(centre, bodies, r, 10, 10).join() === "1,2,4,5,0", raisedBodies(centre, bodies, r, 10, 10).join());
  check("at most the most raised rise", raisedBodies(centre, bodies, r, 3, 10).join() === "1,2,4");
  check("at most the free places rise", raisedBodies(centre, bodies, r, 3, 2).join() === "1,2");
  check("no free place raises none", raisedBodies(centre, bodies, r, 3, 0).length === 0);
  check("a full limit (negative room) raises none", raisedBodies(centre, bodies, r, 3, -1).length === 0);
  check("no body in the ring raises none", raisedBodies({ x: 0, y: 0 }, bodies, 5, 3, 3).length === 0);
  check("no bodies at all raises none", raisedBodies(centre, [], r, 3, 3).length === 0);
  const tie = [at(210, 200), at(190, 200)];
  check("on a tie the earlier body rises first", raisedBodies(centre, tie, r, 1, 1).join() === "0");
}

// REQ-178: a body behind a wall from the whelp does not rise.
{
  const wall = createBlockedTiles([{ kind: "wall", col: 5, row: 5 }]);
  const whelp = { x: 3 * TILE_SIZE + 8, y: 5 * TILE_SIZE + 8 };
  const bodies = [at(7 * TILE_SIZE + 8, 5 * TILE_SIZE + 8), at(4 * TILE_SIZE + 8, 5 * TILE_SIZE + 8), at(7 * TILE_SIZE + 8, 3 * TILE_SIZE + 8)];
  const centre = { x: 6 * TILE_SIZE, y: 5 * TILE_SIZE };
  const sees = (p: { x: number; y: number }): boolean => !segmentHitsBlockedTile(whelp, p, TILE_SIZE, wall);
  check("a body behind a wall is not raised", raisedBodies(centre, bodies, 4 * TILE_SIZE, 5, 5, sees).sort().join() === "1,2", raisedBodies(centre, bodies, 4 * TILE_SIZE, 5, 5, sees).join());
  check("without the check the same body would rise", raisedBodies(centre, bodies, 4 * TILE_SIZE, 5, 5).includes(0));
}

// REQ-182: a creature at 0 HP this frame is no target and takes no hit.
{
  const m = createMinion(createBody(BLOB, { x: 160, y: 160 }), 0.5, 20);
  const dying = { position: { x: 160 + 8, y: 160 }, defeated: false, hp: 0 };
  check("a creature at 0 HP is no target", nearestTarget({ x: 160, y: 160 }, [dying], new Set()) === -1);
  check("a creature at 0 HP takes no hit and spends no cooldown", (() => { const s = stepMinion(m, { x: 160, y: 160 }, [dying], DT, OPEN); return s.hit === -1 && s.state?.attackCooldownSec === 0; })());
  check("the next living creature is the target instead", nearestTarget({ x: 160, y: 160 }, [dying, { position: { x: 160 + 40, y: 160 }, defeated: false, hp: 2 }], new Set()) === 1);
}

// REQ-176, REQ-180: a minion rises at its body, with half its type's HP rounded up.
{
  const body = createBody(BLOB, { x: 30, y: 40 });
  const m = createMinion(body, 0.5, 20);
  check("a minion is at its body's position", m.position.x === 30 && m.position.y === 40);
  check("a minion holds its body's type", m.type.id === "blob");
  check("a blob (6 HP) rises with 3", m.hp === 3);
  check("a brute (30 HP) rises with 15", createMinion(createBody(BRUTE, { x: 0, y: 0 }), 0.5, 20).hp === 15);
  check("an odd HP rounds up", createMinion(createBody({ ...BLOB, maxHp: 5 }, { x: 0, y: 0 }), 0.5, 20).hp === 3);
  check("a minion never rises with no HP", createMinion(createBody({ ...BLOB, maxHp: 1 }, { x: 0, y: 0 }), 0.1, 20).hp === 1);
  check("a minion starts with its whole life and no cooldown", m.leftSec === 20 && m.attackCooldownSec === 0);
  check("a minion keeps its own copy of the position", (() => { body.position.x = 99; return m.position.x === 30; })());
}

// REQ-182: a minion's damage is its type's, melee, before the creature's Defence.
{
  check("an unarmed type hits for its contact damage", minionHitDamage(BLOB) === BLOB.contactDamage);
  check("an armed type hits for its Attack plus its weapon's bonus", minionHitDamage(BRUTE) === BRUTE.attack + 4, `${minionHitDamage(BRUTE)}`);
}

// REQ-181: a minion goes for the nearest creature in sight with a clear line, else follows its whelp.
{
  const from = { x: 160, y: 160 };
  const sight = MINION_SIGHT_TILES * TILE_SIZE;
  const none = new Set<string>();
  check("the nearest creature in sight is the target", nearestTarget(from, [at(160 + 60, 160), at(160 + 30, 160)], none) === 1);
  check("a defeated creature is no target", nearestTarget(from, [at(160 + 20, 160, true), at(160 + 50, 160)], none) === 1);
  check("a creature past sight is no target", nearestTarget(from, [at(160 + sight + 1, 160)], none) === -1);
  check("a creature on the edge of sight is a target", nearestTarget(from, [at(160 + sight, 160)], none) === 0);
  const wall = createBlockedTiles([{ kind: "wall", col: 11, row: 10 }]);
  check("a creature behind a wall is no target", nearestTarget(from, [at(12 * TILE_SIZE + 8, 160)], wall) === -1);
  check("a nearer creature with a clear line wins over one behind a wall", nearestTarget(from, [at(12 * TILE_SIZE + 8, 160), at(160, 160 + 40)], wall) === 1);
  check("a tie goes to the first", nearestTarget(from, [at(160 + 30, 160), at(160 - 30, 160)], none) === 0);
  check("no creatures is no target", nearestTarget(from, [], none) === -1);
}

// REQ-181: movement.
{
  const m = createMinion(createBody(BLOB, { x: 160, y: 160 }), 0.5, 20);
  const toward = stepMinion(m, { x: 160, y: 160 }, [at(160 + 40, 160)], 0.1, OPEN);
  check("a minion with a creature in sight goes toward it", toward.state !== null && toward.state.position.x > 160 && toward.state.position.y === 160);
  check("it moves at its type's chase speed", Math.abs((toward.state?.position.x ?? 0) - (160 + BLOB.chaseSpeed * 0.1)) < 1e-6, `${toward.state?.position.x}`);
  const owner = { x: 160 + 10 * TILE_SIZE, y: 160 };
  const follow = stepMinion(m, owner, [], 0.1, OPEN);
  check("with no creature it follows its whelp", follow.state !== null && follow.state.position.x > 160);
  const near = stepMinion(m, { x: 160 + MINION_FOLLOW_TILES * TILE_SIZE, y: 160 }, [], 0.1, OPEN);
  check("it stops within the follow distance of its whelp", near.state?.position.x === 160 && near.state?.position.y === 160);
  const walled = stepMinion(m, owner, [], 0.1, { ...OPEN, isBlocked: (p) => p.x > 162 });
  check("an obstacle stops it", (walled.state?.position.x ?? 999) <= 162);
  const edge = stepMinion({ ...m, position: { x: OPEN.bounds.maxX, y: 160 } }, { x: OPEN.bounds.maxX + 500, y: 160 }, [], 0.1, OPEN);
  check("it never leaves the map", (edge.state?.position.x ?? 999) <= OPEN.bounds.maxX);
  check("the input is not changed", m.position.x === 160 && m.leftSec === 20);
}

// REQ-182: the attack. A minion hits a creature it touches, once the cooldown has run out, and the cooldown starts again.
{
  const m = createMinion(createBody(BLOB, { x: 160, y: 160 }), 0.5, 20);
  const touching = at(160 + CREATURE_SIZE - 2, 160);
  const hit = stepMinion(m, { x: 160, y: 160 }, [touching], DT, OPEN);
  check("a minion touching a creature hits it", hit.hit === 0 && hit.damage === BLOB.contactDamage);
  check("the cooldown starts after a hit", hit.state?.attackCooldownSec === CREATURE_CONTACT_COOLDOWN_SEC);
  const again = stepMinion(hit.state as MinionState, { x: 160, y: 160 }, [touching], DT, OPEN);
  check("it does not hit again during the cooldown", again.hit === -1);
  let state = hit.state as MinionState;
  let hits = 0;
  for (let i = 0; i < 60 * 3; i++) {
    const s = stepMinion(state, { x: 160, y: 160 }, [touching], DT, OPEN);
    if (s.hit >= 0) hits++;
    state = s.state as MinionState;
  }
  check("it hits about once a second while it touches", hits === 3, `${hits}`);
  check("it does not hit a creature it is not touching", stepMinion(m, { x: 160, y: 160 }, [at(160 + CREATURE_SIZE + 5, 160)], DT, OPEN).hit === -1);
  check("it does not hit a defeated creature", stepMinion(m, { x: 160, y: 160 }, [at(160, 160, true)], DT, OPEN).hit === -1);
  const two = stepMinion(m, { x: 160, y: 160 }, [at(160 + 9, 160), at(160 + 4, 160)], DT, OPEN);
  check("it hits the nearest creature it touches", two.hit === 1);
  const brute = createMinion(createBody(BRUTE, { x: 160, y: 160 }), 0.5, 20);
  check("an armed minion hits for its weapon damage", stepMinion(brute, { x: 160, y: 160 }, [touching], DT, OPEN).damage === minionHitDamage(BRUTE));
}

// REQ-184, REQ-186: the time runs out, and the fade follows it.
{
  const m = createMinion(createBody(BLOB, { x: 160, y: 160 }), 0.5, 1);
  const a = stepMinion(m, { x: 160, y: 160 }, [], 0.5, OPEN);
  check("a minion's time counts down", a.state?.leftSec === 0.5);
  const b = stepMinion(a.state as MinionState, { x: 160, y: 160 }, [], 0.5, OPEN);
  check("a minion whose time reaches zero crumbles", b.state === null && b.hit === -1);
  check("a crumbling minion lands no last hit", stepMinion({ ...m, leftSec: 0.001 }, { x: 160, y: 160 }, [at(160, 160)], 0.1, OPEN).hit === -1);
  check("a minion is solid until the fade starts and clear at its end", bodyOpacity({ leftSec: MINION_FADE_SEC }, MINION_FADE_SEC) === 1 && bodyOpacity({ leftSec: 0 }, MINION_FADE_SEC) === 0);
}

// Mystic and Summoner clans 02. REQ-MS-8, REQ-MS-10: what Summon calls.
{
  const one = [BLOB];
  const two = [BLOB, BRUTE];
  const fixed = (...values: number[]) => { let i = 0; return () => values[i++ % values.length]; };
  check("a list of one calls that type for each minion", summonedTypes(one, 2, 4, () => 0.7).map((t) => t.id).join() === "blob,blob");
  check("a list of two picks by the random source", summonedTypes(two, 3, 4, fixed(0, 0.5, 0.99)).map((t) => t.id).join() === "blob,brute,brute");
  check("a source at the low end picks the first", summonedTypes(two, 1, 4, () => 0)[0] === BLOB);
  check("a source of 1 does not run past the list", summonedTypes(two, 1, 4, () => 1)[0] === BRUTE);
  check("it calls the count when there is room", summonedTypes(one, 2, 4, () => 0).length === 2);
  check("it calls only the free places under the limit", summonedTypes(one, 3, 1, () => 0).length === 1);
  check("a full limit calls none", summonedTypes(one, 2, 0, () => 0).length === 0);
  check("a limit already passed calls none", summonedTypes(one, 2, -1, () => 0).length === 0);
  check("an empty list calls none", summonedTypes([], 2, 4, () => 0).length === 0);
  const m = createMinion({ type: BLOB, position: { x: 5, y: 5 } }, 1, 30);
  check("a summoned slime has its type's full HP and the given life", m.hp === BLOB.maxHp && m.leftSec === 30);
  const s = stepMinion(m, { x: 5, y: 5 }, [], 1, OPEN);
  check("a summoned slime steps by the existing rules, counting its time down", s.state !== null && s.state.leftSec === 29);
}

// Undead take damage: REQ-191, REQ-193, REQ-195, REQ-196, REQ-201.
{
  const from = { x: 0, y: 0 };
  const m = (x: number, hp = 3) => ({ position: { x, y: 0 }, hp });
  check("REQ-191: a minion nearer than a whelp is chosen", JSON.stringify(chooseCreatureTarget(from, [{ x: 50, y: 0 }], [m(20)])) === '{"kind":"minion","index":0}');
  check("REQ-191: a whelp nearer than a minion is chosen", chooseCreatureTarget(from, [{ x: 20, y: 0 }], [m(50)])?.kind === "whelp");
  check("REQ-191: a tie goes to the whelp", chooseCreatureTarget(from, [{ x: 30, y: 0 }], [m(30)])?.kind === "whelp");
  check("REQ-191: the earlier wins a tie in a list", chooseCreatureTarget(from, [], [m(30), m(-30)])?.index === 0);
  check("REQ-191: no whelp and no minion gives none", chooseCreatureTarget(from, [], []) === null);
  check("REQ-191: a minion at 0 HP is passed over", chooseCreatureTarget(from, [], [m(10, 0), m(40)])?.index === 1);

  const mn = createMinion({ type: BLOB, position: { x: 0, y: 0 } }, 1, 20);
  const hurt = damageMinion(mn, 1);
  check("REQ-196: a hit leaving HP changes only HP", hurt.hp === mn.hp - 1 && !minionDefeated(hurt) && hurt.leftSec === mn.leftSec && mn.hp === mn.maxHp);
  check("REQ-196: a hit to 0 defeats it", minionDefeated(damageMinion(mn, mn.hp)));
  check("REQ-193: a hit past 0 stops at 0", damageMinion(mn, mn.hp + 5).hp === 0);
  check("REQ-193: a negative hit heals nothing", damageMinion(mn, -2).hp === mn.hp);

  const bow = findWeapon("bow");
  const shot = createProjectile({ x: 0, y: 100 }, { x: 1, y: 0 }, bow, 2, 400, "enemy");
  const run = (targets: { position: { x: number; y: number }; defeated: boolean; touchPx?: number }[]): number => {
    let st: typeof shot | null = shot;
    for (let i = 0; i < 600 && st; i++) {
      const step = stepProjectile(st, 1 / 60, new Set(), targets, 1280, 960);
      if (step.hitIndex >= 0) return step.hitIndex;
      st = step.state;
    }
    return -1;
  };
  const touchPx = CREATURE_SIZE / 2 + 4;
  const whelp = { position: { x: 300, y: 100 }, defeated: false };
  const minion = { position: { x: 150, y: 100 }, defeated: false, touchPx };
  check("REQ-195: a shot hits the first of whelp and minion on its path", run([whelp, minion]) === 1);
  check("REQ-195: a minion at 0 HP is flown past, to the whelp", run([whelp, { ...minion, defeated: true }]) === 0);
  check("REQ-195: a down whelp is passed over, the minion is hit", run([{ ...whelp, position: { x: 100, y: 100 }, defeated: true }, minion]) === 1);
  check("REQ-195: a minion is touched at creature size", run([{ position: { x: 150, y: 100 + CREATURE_SIZE / 2 }, defeated: false, touchPx }]) === 0);
}

console.log(failures === 0 ? "All minion checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
