// Weapon rules (PRD 14, PRD 16, PRD 17). Pure functions with no Phaser import, so they can be checked without a renderer.
import { TILE_SIZE } from "../config/map";
import { WEAPONS, WeaponDef, WeaponKind } from "../config/weapons";
import { validateEffect } from "./effects";

const KINDS: readonly WeaponKind[] = ["melee", "ranged"];

// Checks the weapon table at startup, so a bad entry fails at startup and not in play (REQ-44, PRD 17 REQ-65).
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
    if (typeof w.range !== "number" || !Number.isFinite(w.range) || w.range <= 0) {
      throw new Error(`Weapon ${w.name} needs a Range above zero. Set it in config/weapons.ts.`);
    }
    if (typeof w.attackBonus !== "number" || !Number.isFinite(w.attackBonus)) {
      throw new Error(`Weapon ${w.name} has no Attack bonus. Set it in config/weapons.ts.`);
    }
    if (!Number.isFinite(w.cooldownSec) || w.cooldownSec < 0) {
      throw new Error(`Weapon ${w.name} has a negative or missing cooldown. Fix it in config/weapons.ts.`);
    }
    if (w.kind === "ranged" && (w.projectileSpeedPx === undefined || !(w.projectileSpeedPx > 0))) {
      throw new Error(`Ranged weapon ${w.name} needs a projectile speed above zero. Set it in config/weapons.ts.`);
    }
    // Status effects 01, REQ-110: the effect is checked here, so its error names the weapon.
    if (w.effect !== undefined) {
      validateEffect(w.effect, `Weapon ${w.name} in config/weapons.ts`);
      // Haste helps its target and only a support skill puts it on a whelp (Support magic 02).
      if (w.effect.kind === "haste") {
        throw new Error(`Weapon ${w.name} in config/weapons.ts has a haste effect. Only a support skill can apply haste.`);
      }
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

// A Range in tiles, as pixels. Attacks reach this far from the whelp (PRD 17, REQ-69).
export function rangePx(rangeTiles: number): number {
  return rangeTiles * TILE_SIZE;
}
