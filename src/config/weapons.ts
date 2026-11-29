// Weapon table (PRD 14). No Phaser import, so state code can read it too.
// Each weapon has a name, a kind ("melee" or "ranged"), a reach, a cooldown and a damage modifier. Adding a weapon is one entry here.
// All values are placeholders, to be tuned in playtesting.

export type WeaponKind = "melee" | "ranged";

export interface WeaponDef {
  // The key the whelp's stats keep for its chosen weapon. Unique.
  id: string;
  // The name shown on the Stats tab.
  name: string;
  kind: WeaponKind;
  // Melee: how far the swing reaches, centre to centre (REQ-45). Ranged: how far the projectile flies before it is removed (REQ-46).
  reachPx: number;
  // Seconds between attacks with this weapon (REQ-48).
  cooldownSec: number;
  // Added to the whelp's Attack stat for each hit (REQ-48). Zero for both weapons until playtesting.
  damageModifier: number;
  // Ranged only: how fast the projectile flies, in pixels per second (REQ-46).
  projectileSpeedPx?: number;
}

export const WEAPONS: readonly WeaponDef[] = [
  { id: "claw", name: "Claw", kind: "melee", reachPx: 24, cooldownSec: 0.5, damageModifier: 0 },
  { id: "spit", name: "Spit", kind: "ranged", reachPx: 96, cooldownSec: 0.8, damageModifier: 0, projectileSpeedPx: 160 },
];

// The weapon a new whelp starts with (REQ-47). Both weapons are available from the start.
export const WEAPON_START_ID = "claw";

// Radius of a projectile's dot, in pixels. A creature is touched when the projectile comes within its half-size plus this.
export const PROJECTILE_RADIUS_PX = 2;
