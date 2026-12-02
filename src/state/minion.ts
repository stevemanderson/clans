// Minion rules (Raise Dead 03). Pure functions with no Phaser import, so they can be checked without a renderer.
// A minion is a raised body that fights creatures for the whelp that raised it. It is not a creature: it never joins the creature
// list, whose indices belong to Trial goals, kill credit and respawn timers (REQ-180). The scene holds its owner beside its state.
import { CREATURE_CONTACT_COOLDOWN_SEC, CREATURE_SIZE } from "../config/creature";
import { TILE_SIZE } from "../config/map";
import { MINION_FOLLOW_TILES, MINION_SIGHT_TILES } from "../config/minion";
import type { EnemyType } from "../config/enemy-types";
import type { Body } from "./body";
import { enemyWeapon } from "./enemy-types";
import { enemyHitDamage } from "./enemy-attack";
import { Blocked, Bounds, length, nextPosition, Vec2 } from "./movement";
import { segmentHitsBlockedTile } from "./obstacles";

export interface MinionState {
  type: EnemyType;
  position: Vec2;
  hp: number;
  // The HP it rose with, for its bar.
  maxHp: number;
  // Seconds before it crumbles.
  leftSec: number;
  // Seconds until it can hit again. Zero means it can hit now.
  attackCooldownSec: number;
}

// What a step needs from the scene: the map bounds, the obstacle check for a creature-sized box, and the blocked tiles for line of sight.
export interface MinionEnv {
  bounds: Bounds;
  isBlocked: Blocked;
  blockedTiles: ReadonlySet<string>;
}

export interface MinionStep {
  // The minion after this frame, or null when its time ran out (REQ-184).
  state: MinionState | null;
  // Index of the creature it hit this frame, or -1.
  hit: number;
  // The raw damage of that hit, before the creature's Defence.
  damage: number;
}

// The centre of Raise Dead's ring: `distancePx` from the whelp along its aim (REQ-176).
export function raiseCentre(origin: Vec2, aim: Vec2, distancePx: number): Vec2 {
  return { x: origin.x + aim.x * distancePx, y: origin.y + aim.y * distancePx };
}

// The whelps a support skill acts on (Support magic 01, REQ-SUP-2): the indices of those whose centre is within `radiusPx` of the ring's
// centre, the edge included. A downed whelp is not in the game, so `up` says which are. The caster is a whelp like any other.
export function whelpsInRing(centre: Vec2, whelps: ReadonlyArray<{ position: Vec2; up: boolean }>, radiusPx: number): number[] {
  const out: number[] = [];
  whelps.forEach((w, i) => {
    if (w.up && length({ x: w.position.x - centre.x, y: w.position.y - centre.y }) <= radiusPx) {
      out.push(i);
    }
  });
  return out;
}

// Which bodies rise (REQ-178): the indices of those whose centre is within `radiusPx` of the ring's centre, the edge included, the
// nearest to the centre first (the lower index first on a tie), at most `maxRaised` and at most `freePlaces` under the whelp's minion limit.
// `reachable` says whether the whelp can see a body's place, so a ring past a wall does not raise what is on the far side.
export function raisedBodies(
  centre: Vec2,
  bodies: ReadonlyArray<Pick<Body, "position">>,
  radiusPx: number,
  maxRaised: number,
  freePlaces: number,
  reachable: (position: Vec2) => boolean = () => true,
): number[] {
  const room = Math.max(0, Math.min(maxRaised, freePlaces));
  return bodies
    .map((b, index) => ({ index, dist: length({ x: b.position.x - centre.x, y: b.position.y - centre.y }), position: b.position }))
    .filter((c) => c.dist <= radiusPx && reachable(c.position))
    .sort((a, b) => a.dist - b.dist || a.index - b.index)
    .slice(0, room)
    .map((c) => c.index);
}

// A minion raised from a body, at its place, with `hpFraction` of its type's HP rounded up (so never none) and `lifeSec` to live (REQ-176, REQ-180).
export function createMinion(body: Pick<Body, "type" | "position">, hpFraction: number, lifeSec: number): MinionState {
  const hp = Math.max(1, Math.ceil(body.type.maxHp * hpFraction));
  return {
    type: body.type,
    position: { ...body.position },
    hp,
    maxHp: hp,
    leftSec: lifeSec,
    attackCooldownSec: 0,
  };
}

// The types Summon calls (Mystic and Summoner clans 02, REQ-MS-8): one for each minion it calls, each picked at random from the skill's list,
// at most `count` and at most `freePlaces` under the whelp's minion limit. `random` returns a number from 0 up to but not including 1, so a
// test can fix it. A full limit calls none.
export function summonedTypes(types: readonly EnemyType[], count: number, freePlaces: number, random: () => number): EnemyType[] {
  const room = Math.max(0, Math.min(count, freePlaces));
  const out: EnemyType[] = [];
  for (let i = 0; i < room && types.length > 0; i++) {
    out.push(types[Math.min(types.length - 1, Math.max(0, Math.floor(random() * types.length)))]);
  }
  return out;
}

// What a minion's hit deals before the creature's Defence (REQ-182): its type's contact damage, or for an armed type its Attack plus its
// weapon's Attack bonus. Melee only, whatever the weapon's kind.
export function minionHitDamage(type: EnemyType): number {
  const weapon = enemyWeapon(type);
  return weapon ? enemyHitDamage(type, weapon) : type.contactDamage;
}

// A creature at 0 HP is as good as down: it is only marked defeated later in the frame, so a minion skips it too, as it skips a defeated one.
type Target = { position: Vec2; defeated: boolean; hp?: number };

function isUp(c: Target): boolean {
  return !c.defeated && (c.hp ?? 1) > 0;
}

// Index of the nearest creature that is up within sight with no wall between, or -1 (REQ-181). The first wins a tie, so it does not flicker.
export function nearestTarget(from: Vec2, creatures: ReadonlyArray<Target>, blocked: ReadonlySet<string>, sightPx = MINION_SIGHT_TILES * TILE_SIZE): number {
  let best = -1;
  let bestDist = Infinity;
  creatures.forEach((c, i) => {
    if (!isUp(c)) {
      return;
    }
    const dist = length({ x: c.position.x - from.x, y: c.position.y - from.y });
    if (dist <= sightPx && dist < bestDist && !segmentHitsBlockedTile(from, c.position, TILE_SIZE, blocked)) {
      best = i;
      bestDist = dist;
    }
  });
  return best;
}

// True when two creature-sized boxes overlap. Touching an edge does not count, as for whelps and creatures.
function inContact(a: Vec2, b: Vec2): boolean {
  return Math.abs(a.x - b.x) < CREATURE_SIZE && Math.abs(a.y - b.y) < CREATURE_SIZE;
}

// Advances a minion one frame (REQ-181, REQ-182, REQ-184). It goes for the nearest creature in sight at its type's chase speed, else
// follows its whelp at the same speed and stops within the follow distance. It hits the nearest creature it is touching when its
// cooldown has run out. Its time counts down and the step returns null when it is spent. The input is not changed.
export function stepMinion(m: MinionState, owner: Vec2, creatures: ReadonlyArray<Target>, dtSec: number, env: MinionEnv): MinionStep {
  const leftSec = m.leftSec - dtSec;
  if (leftSec <= 0) {
    return { state: null, hit: -1, damage: 0 };
  }
  const target = nearestTarget(m.position, creatures, env.blockedTiles);
  const goal = target >= 0 ? creatures[target].position : owner;
  const toGoal = { x: goal.x - m.position.x, y: goal.y - m.position.y };
  const dist = length(toGoal);
  const follows = target < 0;
  const stay = follows && dist <= MINION_FOLLOW_TILES * TILE_SIZE;
  const dir = dist > 0 && !stay ? { x: toGoal.x / dist, y: toGoal.y / dist } : { x: 0, y: 0 };
  const position = stay ? m.position : nextPosition(m.position, dir, m.type.chaseSpeed, dtSec, env.bounds, env.isBlocked);

  let attackCooldownSec = Math.max(0, m.attackCooldownSec - dtSec);
  let hit = -1;
  let damage = 0;
  if (attackCooldownSec <= 0) {
    let bestDist = Infinity;
    creatures.forEach((c, i) => {
      if (!isUp(c) || !inContact(position, c.position)) {
        return;
      }
      const d = length({ x: c.position.x - position.x, y: c.position.y - position.y });
      if (d < bestDist) {
        bestDist = d;
        hit = i;
      }
    });
    if (hit >= 0) {
      damage = minionHitDamage(m.type);
      attackCooldownSec = CREATURE_CONTACT_COOLDOWN_SEC;
    }
  }
  return { state: { ...m, position, leftSec, attackCooldownSec }, hit, damage };
}

// What a creature can go for (Undead take damage, REQ-191): a whelp that is up or a minion, by its index in the list it was passed in.
export type CreatureTarget = { kind: "whelp" | "minion"; index: number };

// The nearest target by centre-to-centre distance, or null when there is none (REQ-191). `whelps` are the positions of those that are up;
// a minion at 0 HP is passed over. On a tie a whelp wins over a minion, and the earlier in each list wins over a later one.
export function chooseCreatureTarget(from: Vec2, whelps: ReadonlyArray<Vec2>, minions: ReadonlyArray<{ position: Vec2; hp: number }>): CreatureTarget | null {
  let best: CreatureTarget | null = null;
  let bestDist = Infinity;
  const consider = (kind: CreatureTarget["kind"], index: number, at: Vec2): void => {
    const dist = length({ x: at.x - from.x, y: at.y - from.y });
    if (dist < bestDist) {
      best = { kind, index };
      bestDist = dist;
    }
  };
  whelps.forEach((w, i) => consider("whelp", i, w));
  minions.forEach((m, i) => {
    if (m.hp > 0) {
      consider("minion", i, m.position);
    }
  });
  return best;
}

// A minion after a hit (REQ-193, REQ-196): the raw damage off its HP, never below zero. It has no Defence. The input is not changed.
export function damageMinion(m: MinionState, raw: number): MinionState {
  return { ...m, hp: Math.max(0, m.hp - Math.max(0, raw)) };
}

// True when a minion has no HP left and crumbles (REQ-196).
export function minionDefeated(m: Pick<MinionState, "hp">): boolean {
  return m.hp <= 0;
}
