// Projectile rules for ranged weapons (PRD 14, spit). Pure functions with no Phaser import, so they can be checked without a renderer.
import { CREATURE_SIZE } from "../config/creature";
import { WHELP_SIZE } from "../config/whelp";
import { TILE_SIZE } from "../config/map";
import { PROJECTILE_RADIUS_PX, WeaponDef } from "../config/weapons";
import { boxHitsBlockedTile } from "./obstacles";
import { length, Vec2 } from "./movement";

// Path sampling step, in pixels. Finer than a tile and than a creature, so a projectile cannot skip past what it touches.
const SAMPLE_PX = 1;
// Reach left below this is float rounding, not reach (see stepProjectile).
const REACH_EPSILON_PX = 1e-9;
// A target is touched when the projectile's centre comes within the target's half-size plus the projectile radius.
export const CREATURE_TOUCH_PX = CREATURE_SIZE / 2 + PROJECTILE_RADIUS_PX;
const WHELP_TOUCH_PX = WHELP_SIZE / 2 + PROJECTILE_RADIUS_PX;

// Who fired a projectile (Status effects 02). A whelp's shots hit creatures, an enemy's hit whelps, and neither hits its
// own side: the caller passes the other side as the targets.
export type ProjectileSide = "whelp" | "enemy";

export interface ProjectileState {
  position: Vec2;
  // Unit vector the projectile flies along: the aim when it was fired.
  dir: Vec2;
  speedPx: number;
  // Distance left before the projectile is removed at the end of its reach (REQ-46).
  reachLeftPx: number;
  // Damage to the first target it hits: the shooter's Attack total when it was fired (PRD 17, REQ-68). For an enemy's shot,
  // the whelp's Defence comes off when it lands (Status effects 02, REQ-117).
  damage: number;
  side: ProjectileSide;
}

export interface ProjectileStep {
  // The projectile after this frame, or null when it was removed this frame.
  state: ProjectileState | null;
  // Index of the creature it hit this frame, or -1 when it hit none.
  hitIndex: number;
  // Where it is after this frame, or where it ended: the point it touched a creature, the last free point before a wall, or the
  // map edge or end of its reach. A burst skill bursts here (Clan skills 02, REQ-150).
  endAt: Vec2;
}

export interface ProjectileTarget {
  position: Vec2;
  defeated: boolean;
  // How close the projectile's centre must come to touch it, when it is not the side's usual target: a minion is touched at creature
  // size by an enemy's shot (Undead take damage, REQ-195).
  touchPx?: number;
}

// A skill's ball fired from `origin` along `dir` (a unit vector) at `speedPx`, flying `reachPx` at most (Clan skills 02, REQ-150). It
// is a whelp's projectile, so it flies by the same rules and stops on the same things as a bow's. Its `damage` is not used: the
// burst deals the damage, to every creature in its radius.
export function createSkillProjectile(origin: Vec2, dir: Vec2, speedPx: number, reachPx: number): ProjectileState {
  return { position: { ...origin }, dir: { ...dir }, speedPx, reachLeftPx: reachPx, damage: 0, side: "whelp" };
}

// A projectile fired from `origin` along `dir` (a unit vector), with the weapon's speed (REQ-46), the whelp's Range total in
// pixels as its reach (PRD 17, REQ-69), and the whelp's Attack total as its damage (PRD 17, REQ-68).
// `side` is the shooter's side: a whelp's by default, or an enemy's (Status effects 02).
export function createProjectile(
  origin: Vec2,
  dir: Vec2,
  weapon: WeaponDef,
  damage: number,
  reachPx: number,
  side: ProjectileSide = "whelp",
): ProjectileState {
  if (weapon.kind !== "ranged" || !weapon.projectileSpeedPx) {
    throw new Error(`Weapon ${weapon.name} is not a ranged weapon with a projectile speed. Fix config/weapons.ts.`);
  }
  return {
    position: { ...origin },
    dir: { ...dir },
    speedPx: weapon.projectileSpeedPx,
    reachLeftPx: reachPx,
    damage,
    side,
  };
}

// Advances one projectile one frame. It is removed when it touches an obstacle, when it touches a living creature (that creature is
// the hit), when it leaves the map (the map edge), or when its reach runs out (REQ-46). A defeated creature is passed through.
// The map size comes from its definition (Academy and Trials 02).
export function stepProjectile(
  p: ProjectileState,
  dtSec: number,
  blocked: ReadonlySet<string>,
  targets: ReadonlyArray<ProjectileTarget>,
  mapWidthPx: number,
  mapHeightPx: number,
): ProjectileStep {
  const move = Math.min(p.speedPx * dtSec, p.reachLeftPx);
  const end: Vec2 = { x: p.position.x + p.dir.x * move, y: p.position.y + p.dir.y * move };

  const touch = firstTouch(p.position, end, blocked, targets, p.side === "enemy" ? WHELP_TOUCH_PX : CREATURE_TOUCH_PX);
  if (touch.kind === "obstacle") {
    return { state: null, hitIndex: -1, endAt: touch.point };
  }
  if (touch.kind === "creature") {
    return { state: null, hitIndex: touch.index, endAt: touch.point };
  }
  const leftMap = end.x < 0 || end.y < 0 || end.x > mapWidthPx || end.y > mapHeightPx;
  const reachLeftPx = p.reachLeftPx - move;
  // A reach left over only by float rounding counts as spent, so a reach that is an exact number of frames ends on that frame.
  if (leftMap || reachLeftPx <= REACH_EPSILON_PX) {
    return { state: null, hitIndex: -1, endAt: { x: Math.min(mapWidthPx, Math.max(0, end.x)), y: Math.min(mapHeightPx, Math.max(0, end.y)) } };
  }
  return { state: { ...p, position: end, reachLeftPx }, hitIndex: -1, endAt: end };
}

// An obstacle ends it at the last free point before the wall, and a creature at the point it touched.
type Touch = { kind: "none" } | { kind: "obstacle"; point: Vec2 } | { kind: "creature"; index: number; point: Vec2 };

// The first thing the path from a to b touches, walking it in small steps: an obstacle tile, or else a living creature.
// Where both are at the same step, the obstacle wins, since the projectile stops at the wall first.
function firstTouch(
  a: Vec2,
  b: Vec2,
  blocked: ReadonlySet<string>,
  targets: ReadonlyArray<ProjectileTarget>,
  touchPx: number,
): Touch {
  const steps = Math.max(1, Math.ceil(length({ x: b.x - a.x, y: b.y - a.y }) / SAMPLE_PX));
  let free: Vec2 = a;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point: Vec2 = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    if (boxHitsBlockedTile(point, 0, TILE_SIZE, blocked)) {
      return { kind: "obstacle", point: free };
    }
    free = point;
    let best = -1;
    let bestDist = Infinity;
    targets.forEach((c, index) => {
      if (c.defeated) {
        return;
      }
      const dist = length({ x: c.position.x - point.x, y: c.position.y - point.y });
      if (dist <= (c.touchPx ?? touchPx) && dist < bestDist) {
        best = index;
        bestDist = dist;
      }
    });
    if (best >= 0) {
      return { kind: "creature", index: best, point };
    }
  }
  return { kind: "none" };
}
