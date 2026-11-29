// Checks for the weapon table (PRD 14, PRD 16): the sword and bow, the startup checks and the damage of a hit.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { WEAPONS, WeaponDef } from "../src/config/weapons";
import { findWeapon, validateWeapons, weaponDamage } from "../src/state/weapons";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The error message from a call that should throw, or "" when it does not throw.
function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

const SWORD = findWeapon("sword");
const BOW = findWeapon("bow");

// REQ-63: the table holds the sword (melee) and the bow (ranged), each with every field set. The claw and spit are gone.
{
  check("REQ-63: the table holds the sword and the bow", WEAPONS.length === 2 && SWORD.kind === "melee" && BOW.kind === "ranged");
  check("REQ-63: the claw and spit are removed", errorOf(() => findWeapon("claw")) !== "" && errorOf(() => findWeapon("spit")) !== "");
  check("REQ-63: the shipped table passes validation", errorOf(() => validateWeapons()) === "", errorOf(() => validateWeapons()));
  check("REQ-63: the sword has a reach, cooldown and damage modifier", SWORD.reachPx > 0 && SWORD.cooldownSec >= 0 && Number.isFinite(SWORD.damageModifier));
  check("REQ-63: the bow has a projectile speed and reach", (BOW.projectileSpeedPx ?? 0) > 0 && BOW.reachPx > 0);
}

// REQ-44: a weapon with an unknown kind fails at startup, not in play.
{
  const bad = [{ ...SWORD, kind: "beam" as "melee" }];
  const message = errorOf(() => validateWeapons(bad));
  check("REQ-44: an unknown kind fails at startup", message.includes("unknown kind") && message.includes("beam"), message);
}

// REQ-44: the other startup checks each name the problem.
{
  check("REQ-44: two weapons sharing an id fail at startup", errorOf(() => validateWeapons([SWORD, { ...BOW, id: "sword" }])).includes("share"));
  check("REQ-44: a zero reach fails at startup", errorOf(() => validateWeapons([{ ...SWORD, reachPx: 0 }])).includes("reach"));
  check("REQ-44: a negative cooldown fails at startup", errorOf(() => validateWeapons([{ ...SWORD, cooldownSec: -1 }])).includes("cooldown"));
  check(
    "REQ-44: a ranged weapon with no projectile speed fails at startup",
    errorOf(() => validateWeapons([{ ...BOW, projectileSpeedPx: undefined }])).includes("projectile speed"),
  );
  check("REQ-44: an unknown weapon id in play throws", errorOf(() => findWeapon("axe")).includes("axe"));
}

// REQ-48: a hit deals the Attack stat plus the weapon's modifier. Both modifiers are zero for now (PRD 14, open questions).
{
  check("REQ-48: the sword deals the Attack stat when its modifier is zero", weaponDamage(2, SWORD) === 2, `damage ${weaponDamage(2, SWORD)}`);
  check("REQ-48: the bow deals the Attack stat when its modifier is zero", weaponDamage(2, BOW) === 2, `damage ${weaponDamage(2, BOW)}`);
  const modded: WeaponDef = { ...BOW, damageModifier: 3 };
  check("REQ-48: a modifier adds to the Attack stat", weaponDamage(2, modded) === 5);
}

console.log(failures === 0 ? "All weapon checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
