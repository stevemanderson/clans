// Weapon table (PRD 14, PRD 16, PRD 17). No Phaser import, so state code can read it too.
// Each weapon has a name, a kind ("melee" or "ranged"), an Attack bonus, a Range, a cooldown and, for a ranged weapon, a projectile speed.
// Adding a weapon is one entry here, and an item in config/items.ts names it (its weaponId). The whelp attacks with the weapon it has equipped (PRD 16, REQ-62).
// All values are placeholders, to be tuned in playtesting.
import { EffectDef, freeze, lightning, poison } from "./effects";

export type WeaponKind = "melee" | "ranged";

export interface WeaponDef {
  // The key an item names it by (config/items.ts). Unique.
  id: string;
  // The name shown in messages.
  name: string;
  kind: WeaponKind;
  // Added to the whelp's Attack total while this weapon is equipped (PRD 17, REQ-65, REQ-66).
  attackBonus: number;
  // How far the attack reaches, in tiles (PRD 17, REQ-65). Melee: the swing's reach. Ranged: how far the projectile flies.
  // state/weapons.ts rangePx turns it into pixels (TILE_SIZE from config/map.ts).
  range: number;
  // Seconds between attacks with this weapon (REQ-48).
  cooldownSec: number;
  // Ranged only: how fast the projectile flies, in pixels per second (REQ-46).
  projectileSpeedPx?: number;
  // A status effect a landed hit can apply, with its own chance and strength (Status effects 01, REQ-110). Built with
  // poison(), freeze() or lightning() from config/effects.ts, which fill in the default strengths.
  effect?: EffectDef;
}

export const WEAPONS: readonly WeaponDef[] = [
  // Effects at chance 1 are placeholders (Status effects 01, open questions), to tune in playtesting.
  { id: "sword", name: "Sword", kind: "melee", attackBonus: 5, range: 2, cooldownSec: 0.5, effect: poison(1) },
  { id: "bow", name: "Bow", kind: "ranged", attackBonus: 3, range: 10, cooldownSec: 0.5, projectileSpeedPx: 160, effect: lightning(1) },
  { id: "pike", name: "Pike", kind: "melee", attackBonus: 4, range: 6, cooldownSec: 0.5, effect: freeze(1) },
];

// What the whelp attacks with when its weapon slot is empty: bare hands, no Attack bonus (so the Attack total is the base
// stat), a short reach and no effect. Not in WEAPONS, so no item can name it.
export const UNARMED: WeaponDef = { id: "unarmed", name: "Unarmed", kind: "melee", attackBonus: 0, range: 1, cooldownSec: 0.5 };

// Radius of a projectile's dot, in pixels. A creature is touched when the projectile comes within its half-size plus this.
export const PROJECTILE_RADIUS_PX = 2;
