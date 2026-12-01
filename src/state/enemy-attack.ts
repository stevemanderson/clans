// An armed enemy's attack (Status effects 02, REQ-117). Pure functions with no Phaser import, so they can be checked without a renderer.
import type { EnemyType } from "../config/enemy-types";
import { TILE_SIZE } from "../config/map";
import type { WeaponDef } from "../config/weapons";
import type { CreatureState } from "./creature";
import { length, Vec2 } from "./movement";
import { segmentHitsBlockedTile } from "./obstacles";
import { rangePx } from "./weapons";
import { contactDamageTaken } from "./whelpStats";

export interface EnemyAttackStep {
  // The creature's attack cooldown after this frame.
  attackCooldownSec: number;
  // True on the frame it swings or fires. The caller applies the hit (melee) or launches the projectile (ranged).
  attacked: boolean;
}

// Advances an armed creature's attack one frame. It attacks its target whelp when the cooldown has run out, the whelp is
// within the weapon's Range (centre to centre), and no wall stands between them; then the cooldown starts again at the
// weapon's. It attacks from anywhere in Range, not only when engaged, since a pike or bow reaches past the engage range.
// A defeated or stalled creature (lightning, Status effects 01) does not attack, though its cooldown still runs down.
export function enemyAttack(
  c: CreatureState,
  whelp: Vec2,
  weapon: WeaponDef,
  dtSec: number,
  blockedTiles: ReadonlySet<string>,
  stalled = false,
): EnemyAttackStep {
  const attackCooldownSec = Math.max(0, c.attackCooldownSec - dtSec);
  if (c.defeated || stalled || attackCooldownSec > 0) {
    return { attackCooldownSec, attacked: false };
  }
  const inRange = length({ x: whelp.x - c.position.x, y: whelp.y - c.position.y }) <= rangePx(weapon.range);
  if (!inRange || segmentHitsBlockedTile(c.position, whelp, TILE_SIZE, blockedTiles)) {
    return { attackCooldownSec, attacked: false };
  }
  return { attackCooldownSec: weapon.cooldownSec, attacked: true };
}

// What an armed enemy's hit deals before the whelp's Defence: its own Attack plus its weapon's Attack bonus (REQ-117).
export function enemyHitDamage(type: EnemyType, weapon: WeaponDef): number {
  return type.attack + weapon.attackBonus;
}

// What a whelp takes from an enemy hit: the raw damage less its Defence, never below zero, as for contact damage.
export function enemyDamageTaken(raw: number, defence: number): number {
  return contactDamageTaken(raw, defence);
}
