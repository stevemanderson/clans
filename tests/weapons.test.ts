// Checks for the weapon rules (PRD 14): the table, the startup checks, the Weapon row cycle, and the damage of a hit.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { WEAPON_START_ID, WEAPONS, WeaponDef } from "../src/config/weapons";
import { createWhelpStats } from "../src/state/whelpStats";
import { findWeapon, nextWeaponId, validateWeapons, weaponDamage } from "../src/state/weapons";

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

const CLAW = findWeapon("claw");
const SPIT = findWeapon("spit");

// REQ-44: the table holds the claw and the spit, each with every field set.
{
  check("REQ-44: the table holds the claw and spit", WEAPONS.length === 2 && CLAW.kind === "melee" && SPIT.kind === "ranged");
  check("REQ-44: the shipped table passes validation", errorOf(() => validateWeapons()) === "", errorOf(() => validateWeapons()));
  check("REQ-44: the claw has a reach, cooldown and damage modifier", CLAW.reachPx > 0 && CLAW.cooldownSec >= 0 && Number.isFinite(CLAW.damageModifier));
  check("REQ-44: spit has a projectile speed", (SPIT.projectileSpeedPx ?? 0) > 0);
}

// REQ-44: a weapon with an unknown kind fails at startup, not in play.
{
  const bad = [{ ...CLAW, kind: "beam" as "melee" }];
  const message = errorOf(() => validateWeapons(bad, "claw"));
  check("REQ-44: an unknown kind fails at startup", message.includes("unknown kind") && message.includes("beam"), message);
}

// REQ-44: the other startup checks each name the problem.
{
  check("REQ-44: two weapons sharing an id fail at startup", errorOf(() => validateWeapons([CLAW, { ...SPIT, id: "claw" }], "claw")).includes("share"));
  check("REQ-44: a zero reach fails at startup", errorOf(() => validateWeapons([{ ...CLAW, reachPx: 0 }], "claw")).includes("reach"));
  check("REQ-44: a negative cooldown fails at startup", errorOf(() => validateWeapons([{ ...CLAW, cooldownSec: -1 }], "claw")).includes("cooldown"));
  check(
    "REQ-44: a ranged weapon with no projectile speed fails at startup",
    errorOf(() => validateWeapons([{ ...SPIT, projectileSpeedPx: undefined }], "spit")).includes("projectile speed"),
  );
  check("REQ-44: a missing starting weapon fails at startup", errorOf(() => validateWeapons([CLAW], "spit")).includes("starting weapon"));
  check("REQ-44: an unknown weapon id in play throws", errorOf(() => findWeapon("bow")).includes("bow"));
}

// REQ-47: both weapons are available from the start, and the whelp starts with the claw.
{
  const stats = createWhelpStats();
  check("REQ-47: a new whelp starts with the claw", stats.weapon === WEAPON_START_ID && stats.weapon === "claw", `weapon ${stats.weapon}`);
}

// REQ-47: confirming on the Weapon row cycles to the next weapon, and back again.
{
  const once = nextWeaponId("claw");
  const twice = nextWeaponId(once);
  check("REQ-47: confirm changes the claw to spit", once === "spit", `now ${once}`);
  check("REQ-47: confirm again changes spit back to the claw", twice === "claw", `now ${twice}`);
}

// The cycle works from a table of any length, and wraps past the end.
{
  const three: WeaponDef[] = [CLAW, SPIT, { ...CLAW, id: "axe", name: "Axe" }];
  check("the cycle visits every weapon in the table", nextWeaponId("spit", three) === "axe" && nextWeaponId("axe", three) === "claw");
}

// REQ-48: a hit deals the Attack stat plus the weapon's modifier. Both modifiers are zero for now (PRD 14, open questions).
{
  check("REQ-48: the claw deals the Attack stat when its modifier is zero", weaponDamage(2, CLAW) === 2, `damage ${weaponDamage(2, CLAW)}`);
  check("REQ-48: spit deals the Attack stat when its modifier is zero", weaponDamage(2, SPIT) === 2, `damage ${weaponDamage(2, SPIT)}`);
  check("REQ-48: a modifier adds to the Attack stat", weaponDamage(2, { ...SPIT, damageModifier: 3 }) === 5);
}

console.log(failures === 0 ? "All weapon checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
