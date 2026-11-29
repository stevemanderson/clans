// Weapon rules (PRD 14). Pure functions with no Phaser import, so they can be checked without a renderer.
import { WEAPON_START_ID, WEAPONS, WeaponDef, WeaponKind } from "../config/weapons";
import { stepTab } from "./menu";

const KINDS: readonly WeaponKind[] = ["melee", "ranged"];

// Checks the weapon table at startup, so a bad entry fails at startup and not in play (REQ-44).
// The starting weapon must be in the table too.
export function validateWeapons(table: readonly WeaponDef[] = WEAPONS, startId: string = WEAPON_START_ID): void {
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
  if (!table.some((w) => w.id === startId)) {
    throw new Error(`The starting weapon "${startId}" is not in the weapon table. Fix config/weapons.ts.`);
  }
}

// The weapon with this id. Throws when there is none, which validateWeapons rules out at startup.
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

// The id of the weapon after this one, wrapping past the end (REQ-47). Confirming on the Weapon row cycles through this.
export function nextWeaponId(id: string, table: readonly WeaponDef[] = WEAPONS): string {
  const index = table.findIndex((w) => w.id === id);
  if (index < 0) {
    throw new Error(`No weapon "${id}" in config/weapons.ts.`);
  }
  return table[stepTab(index, table.length, 1)].id;
}
