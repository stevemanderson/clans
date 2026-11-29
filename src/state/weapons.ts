// Weapon rules (PRD 14, PRD 16). Pure functions with no Phaser import, so they can be checked without a renderer.
import { WEAPONS, WeaponDef, WeaponKind } from "../config/weapons";

const KINDS: readonly WeaponKind[] = ["melee", "ranged"];

// Checks the weapon table at startup, so a bad entry fails at startup and not in play (REQ-44).
export function validateWeapons(table: readonly WeaponDef[] = WEAPONS): void {
  const ids = new Set<string>();
  for (const w of table) {
    if (!KINDS.includes(w.kind)) {
      throw new Error(`Weapon ${w.name} has an unknown kind "${w.kind}". Use "melee" or "ranged" in config/weapons.ts.`);
    }
    if (ids.has(w.id)) {
      throw new Error(`Two weapons share the id "${w.id}". Fix config/weapons.ts.`);
    }
    ids.add(w.id);
    if (!Number.isFinite(w.reachPx) || w.reachPx <= 0) {
      throw new Error(`Weapon ${w.name} needs a reach above zero. Fix it in config/weapons.ts.`);
    }
    if (!Number.isFinite(w.cooldownSec) || w.cooldownSec < 0) {
      throw new Error(`Weapon ${w.name} has a negative or missing cooldown. Fix it in config/weapons.ts.`);
    }
    if (!Number.isFinite(w.damageModifier)) {
      throw new Error(`Weapon ${w.name} has no damage modifier. Set it in config/weapons.ts.`);
    }
    if (w.kind === "ranged" && (w.projectileSpeedPx === undefined || !(w.projectileSpeedPx > 0))) {
      throw new Error(`Ranged weapon ${w.name} needs a projectile speed above zero. Set it in config/weapons.ts.`);
    }
  }
}

// The weapon with this id. Throws when there is none, which the item checks rule out at startup.
export function findWeapon(id: string, table: readonly WeaponDef[] = WEAPONS): WeaponDef {
  const weapon = table.find((w) => w.id === id);
  if (!weapon) {
    throw new Error(`No weapon "${id}" in config/weapons.ts.`);
  }
  return weapon;
}

// Damage of one hit: the whelp's Attack stat plus the weapon's modifier (REQ-48).
export function weaponDamage(attack: number, weapon: WeaponDef): number {
  return attack + weapon.damageModifier;
}
