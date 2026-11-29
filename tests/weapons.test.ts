// Checks for the weapon table (PRD 14, PRD 16, PRD 17): the sword, bow and pike, their Attack bonus and Range, and the startup checks.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { TILE_SIZE } from "../src/config/map";
import { WEAPONS, WeaponDef } from "../src/config/weapons";
import { findWeapon, rangePx, validateWeapons } from "../src/state/weapons";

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
const PIKE = findWeapon("pike");

// REQ-65, REQ-67: the table holds the sword, bow and pike, each with every field set, and the values from the PRD.
{
  check("REQ-65: the table holds the sword, bow and pike", WEAPONS.length === 3 && SWORD.kind === "melee" && BOW.kind === "ranged" && PIKE.kind === "melee");
  check("REQ-67: the sword is Attack 5, Range 2", SWORD.attackBonus === 5 && SWORD.range === 2, `${SWORD.attackBonus}/${SWORD.range}`);
  check("REQ-67: the bow is Attack 3, Range 10", BOW.attackBonus === 3 && BOW.range === 10, `${BOW.attackBonus}/${BOW.range}`);
  check("REQ-67: the pike is Attack 4, Range 6", PIKE.attackBonus === 4 && PIKE.range === 6, `${PIKE.attackBonus}/${PIKE.range}`);
  check("REQ-65: the claw and spit are removed", errorOf(() => findWeapon("claw")) !== "" && errorOf(() => findWeapon("spit")) !== "");
  check("REQ-65: the shipped table passes validation", errorOf(() => validateWeapons()) === "", errorOf(() => validateWeapons()));
  check("REQ-65: the bow has a projectile speed", (BOW.projectileSpeedPx ?? 0) > 0);
  check("REQ-65: the three weapons share one placeholder cooldown", SWORD.cooldownSec === BOW.cooldownSec && BOW.cooldownSec === PIKE.cooldownSec);
}

// Range is in tiles, and config/map.ts turns it into pixels (PRD 17, REQ-69).
{
  check("a Range of 1 is one tile in pixels", rangePx(1) === TILE_SIZE, `${rangePx(1)}`);
  check("the bow's Range of 10 is 10 tiles", rangePx(BOW.range) === 10 * TILE_SIZE, `${rangePx(BOW.range)}`);
}

// REQ-44, REQ-65: a weapon with an unknown kind fails at startup, not in play.
{
  const bad = [{ ...SWORD, kind: "beam" as "melee" }];
  const message = errorOf(() => validateWeapons(bad));
  check("REQ-44: an unknown kind fails at startup", message.includes("unknown kind") && message.includes("beam"), message);
}

// REQ-44, REQ-65: the other startup checks each name the problem.
{
  check("REQ-44: two weapons sharing an id fail at startup", errorOf(() => validateWeapons([SWORD, { ...BOW, id: "sword" }])).includes("share"));
  check("REQ-65: a weapon with no Range fails at startup", errorOf(() => validateWeapons([{ ...PIKE, range: undefined as unknown as number }])).includes("Range"));
  check("REQ-65: a zero Range fails at startup", errorOf(() => validateWeapons([{ ...PIKE, range: 0 }])).includes("Range"));
  check("REQ-65: a weapon with no Attack bonus fails at startup", errorOf(() => validateWeapons([{ ...PIKE, attackBonus: undefined as unknown as number }])).includes("Attack bonus"));
  check("REQ-44: a negative cooldown fails at startup", errorOf(() => validateWeapons([{ ...SWORD, cooldownSec: -1 }])).includes("cooldown"));
  const noSpeed: WeaponDef = { ...BOW, projectileSpeedPx: undefined };
  check("REQ-44: a ranged weapon with no projectile speed fails at startup", errorOf(() => validateWeapons([noSpeed])).includes("projectile speed"));
  check("REQ-44: an unknown weapon id in play throws", errorOf(() => findWeapon("axe")).includes("axe"));
}

console.log(failures === 0 ? "All weapon checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
