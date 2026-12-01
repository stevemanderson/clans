// Checks for the whelp's stats (PRD 11): the starting values, the points from levels, spending, Attack and Defence.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
// The checks read the starting values and per-point increases from config, so tuning them in playtesting does not break them.
import { LEVEL_XP_THRESHOLDS } from "../src/config/xp";
import { WHELP_START_STATS, WHELP_STAT_ORDER, WHELP_STAT_PER_POINT } from "../src/config/stats";
import { WHELP_PX_PER_SPEED_POINT } from "../src/config/whelp";
import { createAttackState, stepAttack } from "../src/state/combat";
import { findWeapon } from "../src/state/weapons";
import { grantXp } from "../src/state/xp";
import { contactDamageTaken, createWhelpStats, moveSpeedPx, spendPoint, takeDamage, validateMoveSpeed, validateStatTable } from "../src/state/whelpStats";
import { findEnemyType } from "../src/state/enemy-types";

const BLOB = findEnemyType("blob");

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

const FRAME_SEC = 1 / 60;

// Starting stats (REQ-32): a new whelp has the configured values and no points.
{
  const stats = createWhelpStats();
  check(
    "a new whelp starts with the configured Max HP, Attack and Defence",
    stats.maxHp === WHELP_START_STATS.maxHp && stats.attack === WHELP_START_STATS.attack && stats.defence === WHELP_START_STATS.defence,
    `Max HP ${stats.maxHp}, Attack ${stats.attack}, Defence ${stats.defence}`,
  );
  check("a new whelp starts at full HP", stats.hp === stats.maxHp, `HP ${stats.hp}`);
  check("a new whelp has no unspent points", stats.unspentPoints === 0, `points ${stats.unspentPoints}`);
}

// Stat table validation: a missing or negative value fails at startup (PRD 11 edge cases).
{
  check("the shipped stat tables pass validation", errorOf(() => validateStatTable()) === "");
  const missing = errorOf(() => validateStatTable({ maxHp: 10, attack: 2 }));
  check("a missing starting value fails at startup", missing.includes("missing") && missing.includes("Defence"), missing);
  const missingPerPoint = errorOf(() => validateStatTable(WHELP_START_STATS, { maxHp: 2, attack: 1 }));
  check("a missing per-point increase fails at startup", missingPerPoint.includes("missing"), missingPerPoint);
  const negative = errorOf(() => validateStatTable({ maxHp: -1, attack: 2, defence: 0 }));
  check("a negative value fails at startup", negative.includes("negative"), negative);
  const zeroMaxHp = errorOf(() => validateStatTable({ maxHp: 0, attack: 2, defence: 0 }));
  check("a starting Max HP of zero fails at startup", zeroMaxHp.includes("zero"), zeroMaxHp);
}

// Points (REQ-33): one per level reached, kept until spent, with no cap.
{
  const stats = createWhelpStats();
  grantXp(stats, LEVEL_XP_THRESHOLDS[2]);
  check("reaching level 2 grants one point", stats.level === 2 && stats.unspentPoints === 1, `level ${stats.level}, points ${stats.unspentPoints}`);

  grantXp(stats, LEVEL_XP_THRESHOLDS[3] - LEVEL_XP_THRESHOLDS[2]);
  check("reaching level 3 gives two points in total", stats.level === 3 && stats.unspentPoints === 2, `level ${stats.level}, points ${stats.unspentPoints}`);

  grantXp(stats, 1000);
  check("XP past the table keeps granting one point per level", stats.unspentPoints === stats.level - 1 && stats.level > 3, `level ${stats.level}, points ${stats.unspentPoints}`);
}

// A level-up that crosses two thresholds grants two points, one per level (PRD 11 edge cases).
{
  const stats = createWhelpStats();
  const reached = grantXp(stats, LEVEL_XP_THRESHOLDS[3]);
  check("a double level-up grants two points", reached.length === 2 && stats.unspentPoints === 2, `levels ${reached.join(",")}, points ${stats.unspentPoints}`);
}

// Spending (REQ-34): no points means nothing changes; a point on Max HP also raises current HP, not to full.
{
  const stats = createWhelpStats();
  const before = { ...stats };
  check("spending with no points returns false", spendPoint(stats, "attack") === false);
  check("spending with no points changes nothing", JSON.stringify(stats) === JSON.stringify(before));

  grantXp(stats, LEVEL_XP_THRESHOLDS[3]);
  takeDamage(stats, 4);
  const hpBefore = stats.hp;
  const maxBefore = stats.maxHp;
  check("spending on Max HP succeeds", spendPoint(stats, "maxHp") === true);
  const increase = WHELP_STAT_PER_POINT.maxHp;
  check("Max HP rises by its per-point increase", stats.maxHp === maxBefore + increase, `Max HP ${stats.maxHp}`);
  check("current HP rises by the same amount, not to full", stats.hp === hpBefore + increase && stats.hp < stats.maxHp, `HP ${stats.hp} of ${stats.maxHp}`);
  check("a spend uses up one point", stats.unspentPoints === 1, `points ${stats.unspentPoints}`);

  spendPoint(stats, "attack");
  check("spending on Attack raises it by its increase", stats.attack === WHELP_START_STATS.attack + WHELP_STAT_PER_POINT.attack, `Attack ${stats.attack}`);
  check("no points are left after the last spend", stats.unspentPoints === 0);
  check("a spend with no points left returns false", spendPoint(stats, "defence") === false && stats.defence === WHELP_START_STATS.defence);
}

// Defence (REQ-35): a plain reduction of contact damage, never below zero.
{
  check("Defence reduces contact damage", contactDamageTaken(3, 1) === 2, `${contactDamageTaken(3, 1)}`);
  check("Defence of 1 cancels the blob's contact damage of 1", contactDamageTaken(BLOB.contactDamage, 1) === 0, `${contactDamageTaken(BLOB.contactDamage, 1)}`);
  check("Defence above the damage never takes it below zero", contactDamageTaken(1, 5) === 0, `${contactDamageTaken(1, 5)}`);
  check("no Defence leaves contact damage as it was", contactDamageTaken(BLOB.contactDamage, 0) === BLOB.contactDamage);
}

// Attack (REQ-35): after one Attack point, a swing deals the new damage.
{
  const stats = createWhelpStats();
  grantXp(stats, LEVEL_XP_THRESHOLDS[2]);
  spendPoint(stats, "attack");
  const sword = findWeapon("sword");
  const damage = stats.attack + sword.attackBonus;
  check("after one Attack point a sword hit deals the new damage", damage === WHELP_START_STATS.attack + WHELP_STAT_PER_POINT.attack + sword.attackBonus, `damage ${damage}`);
  check("after one Attack point a swing still starts the cooldown", stepAttack(createAttackState(), FRAME_SEC, true, sword.cooldownSec).swung);
}

// Speed (PRD 15): a fourth stat after Defence, which sets movement only (REQ-49 to REQ-52).
{
  const start = createWhelpStats();
  check("a new whelp starts with the configured Speed", start.speed === WHELP_START_STATS.speed, `Speed ${start.speed}`);
  check("the starting Speed moves the whelp at today's 60 pixels per second", moveSpeedPx(start) === 60, `${moveSpeedPx(start)} px/s`);
  check("Speed comes after Defence on the Stats tab, and last", WHELP_STAT_ORDER[WHELP_STAT_ORDER.length - 1] === "speed" && WHELP_STAT_ORDER.indexOf("defence") === WHELP_STAT_ORDER.length - 2);

  const stats = createWhelpStats();
  grantXp(stats, LEVEL_XP_THRESHOLDS[2]);
  const hpBefore = stats.hp;
  const maxBefore = stats.maxHp;
  const pxBefore = moveSpeedPx(stats);
  check("spending on Speed succeeds", spendPoint(stats, "speed") === true);
  check("Speed rises by its per-point increase", stats.speed === WHELP_START_STATS.speed + WHELP_STAT_PER_POINT.speed, `Speed ${stats.speed}`);
  check("one Speed point adds the conversion per point to movement", moveSpeedPx(stats) === pxBefore + WHELP_STAT_PER_POINT.speed * WHELP_PX_PER_SPEED_POINT, `${moveSpeedPx(stats)} px/s`);
  check("a Speed point leaves HP and Max HP alone", stats.hp === hpBefore && stats.maxHp === maxBefore);
  check("a Speed spend uses up the one point from level 2", stats.unspentPoints === 0, `points ${stats.unspentPoints}`);

  const zeroSpeed = errorOf(() => validateStatTable({ maxHp: 10, attack: 2, defence: 0, speed: 0 }));
  check("a starting Speed of zero fails at startup", zeroSpeed.includes("zero") && zeroSpeed.includes("Speed"), zeroSpeed);
  const missingSpeed = errorOf(() => validateStatTable({ maxHp: 10, attack: 2, defence: 0 }));
  check("a missing starting Speed fails at startup", missingSpeed.includes("missing") && missingSpeed.includes("Speed"), missingSpeed);
  const negativeSpeed = errorOf(() => validateStatTable({ maxHp: 10, attack: 2, defence: 0, speed: -1 }));
  check("a negative starting Speed fails at startup", negativeSpeed.includes("negative"), negativeSpeed);

  check("the shipped movement conversion passes validation", errorOf(() => validateMoveSpeed()) === "");
  check("a zero movement conversion fails at startup", errorOf(() => validateMoveSpeed(0)).includes("not above zero"));
  check("a negative movement conversion fails at startup", errorOf(() => validateMoveSpeed(-6)).includes("not above zero"));
  check("a missing movement conversion fails at startup", errorOf(() => validateMoveSpeed(Number.NaN)).includes("missing"));
}

console.log(failures === 0 ? "All stats checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
