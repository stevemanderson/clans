// Checks for the XP and level rules (PRD 08): the reward, the thresholds, the cap and the HUD text.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
// The checks read the reward and thresholds from config, so tuning them in playtesting does not break them.
import { LEVEL_XP_THRESHOLDS, XP_PER_DEFEAT, XP_PER_LEVEL_BEYOND_TABLE } from "../src/config/xp";
import { createWhelpStats } from "../src/state/whelpStats";
import { grantXp, validateXpTable, xpForLevel, xpToNextLevel } from "../src/state/xp";
import { hudModel } from "../src/state/hud";
import type { WhelpStats } from "../src/state/whelpStats";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// Defeats needed to reach a level from zero, at the fixed reward.
function defeatsToReach(xp: number): number {
  return Math.ceil(xp / XP_PER_DEFEAT);
}

// A whelp at a given level and XP, for the cases that start mid-growth.
function whelpAt(level: number, xp: number): WhelpStats {
  return { ...createWhelpStats(), level, xp };
}

const threshold2 = LEVEL_XP_THRESHOLDS[2];
const threshold3 = LEVEL_XP_THRESHOLDS[3];

// Starting point: level 1, no XP (REQ-24, the whelp starts at the bottom).
{
  const stats = createWhelpStats();
  check("a new whelp starts at level 1 with no XP", stats.level === 1 && stats.xp === 0, `level ${stats.level}, XP ${stats.xp}`);
}

// Reward: one defeat grants the fixed amount (REQ-23).
{
  const stats = createWhelpStats();
  grantXp(stats, XP_PER_DEFEAT);
  check("one defeat adds the fixed XP reward", stats.xp === XP_PER_DEFEAT, `XP ${stats.xp}, expected ${XP_PER_DEFEAT}`);
  check("one defeat does not level the whelp up on its own", stats.level === 1, `level ${stats.level}`);
}

// Level 2 at its threshold, not one XP before (REQ-24).
{
  const below = whelpAt(1, threshold2 - 1);
  const reachedBelow = grantXp(below, 0);
  check("just under the level 2 threshold stays at level 1", below.level === 1 && reachedBelow.length === 0, `level ${below.level}`);

  const stats = createWhelpStats();
  let reachedAll: number[] = [];
  for (let i = 0; i < defeatsToReach(threshold2); i++) {
    reachedAll = reachedAll.concat(grantXp(stats, XP_PER_DEFEAT));
  }
  check("defeats reach level 2 at its threshold", stats.level === 2 && reachedAll.includes(2), `level ${stats.level}, XP ${stats.xp}`);
}

// A single reward crossing two thresholds raises the level once per threshold (PRD 08 edge cases).
{
  const stats = createWhelpStats();
  const reached = grantXp(stats, threshold3);
  check("a reward crossing both thresholds raises the level once for each", reached.join(",") === "2,3", `levels reached ${reached.join(",") || "none"}`);
  check("that reward ends at level 3", stats.level === 3, `level ${stats.level}`);
}

// There is no level cap: past the last listed level XP keeps rising and the level keeps going, one fixed step per level.
{
  const stats = whelpAt(3, threshold3);
  const reached = grantXp(stats, XP_PER_LEVEL_BEYOND_TABLE);
  check("past the table the level keeps rising", stats.level === 4 && reached.join(",") === "4", `level ${stats.level}`);
  check("past the table XP keeps rising", stats.xp === threshold3 + XP_PER_LEVEL_BEYOND_TABLE, `XP ${stats.xp}`);
  const far = whelpAt(3, threshold3);
  grantXp(far, XP_PER_LEVEL_BEYOND_TABLE * 10);
  check("a big reward past the table raises many levels", far.level === 13, `level ${far.level}`);
  check("each level reached grants a stat point", far.unspentPoints === 10 + (whelpAt(3, threshold3).unspentPoints), `${far.unspentPoints}`);
  check("a level past the table needs the last step more", xpForLevel(4) === threshold3 + XP_PER_LEVEL_BEYOND_TABLE && xpForLevel(10) === threshold3 + 7 * XP_PER_LEVEL_BEYOND_TABLE);
  check("level 1 needs no XP", xpForLevel(1) === 0);
}

// XP past a threshold but short of the cap does not reach the cap early, and an earned overshoot stays on the whelp.
{
  const stats = whelpAt(2, threshold2);
  grantXp(stats, XP_PER_DEFEAT);
  check("XP earned short of the cap keeps rising", stats.xp === threshold2 + XP_PER_DEFEAT && stats.level === 2, `level ${stats.level}, XP ${stats.xp}`);
}

// The next threshold: the level's target. There is always one.
{
  check("level 1 aims at the level 2 threshold", xpToNextLevel(1) === threshold2, `got ${xpToNextLevel(1)}`);
  check("level 2 aims at the level 3 threshold", xpToNextLevel(2) === threshold3, `got ${xpToNextLevel(2)}`);
  check("level 3 aims at the first level past the table", xpToNextLevel(3) === threshold3 + XP_PER_LEVEL_BEYOND_TABLE, `got ${xpToNextLevel(3)}`);
}

// Threshold table: the real one passes, and a missing or unordered one fails at startup (PRD 08 REQ-24).
{
  let realOk = true;
  try {
    validateXpTable();
  } catch {
    realOk = false;
  }
  check("the real threshold table passes validation", realOk);

  const missing = (() => {
    try {
      validateXpTable({ 2: 30, 4: 90 });
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  })();
  check("a missing threshold throws", missing.includes("No XP threshold for level 3"), missing);

  const unordered = (() => {
    try {
      validateXpTable({ 2: 60, 3: 30 });
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  })();
  check("an unordered threshold throws", unordered.includes("must be more than"), unordered);
}

// HUD text and bar (REQ-23, REQ-24): the level and XP, and the bar.
{
  const start = hudModel(createWhelpStats());
  check("HUD at level 1 shows level and XP to the next threshold", start.levelXpText === `Lv 1 Welp  XP 0 / ${threshold2}`, start.levelXpText);
  check("HUD at level 1 starts with an empty XP bar", start.xpFraction === 0, `fraction ${start.xpFraction}`);

  const mid = hudModel(whelpAt(2, threshold2));
  check("HUD at level 2 shows the new level and its XP", mid.levelXpText === `Lv 2 Welp  XP ${threshold2} / ${threshold3}`, mid.levelXpText);

  const past = hudModel(whelpAt(3, threshold3));
  check("HUD past the table shows the next threshold, not MAX", past.levelXpText === `Lv 3 Welp  XP ${threshold3} / ${threshold3 + XP_PER_LEVEL_BEYOND_TABLE}`, past.levelXpText);
}

console.log(failures === 0 ? "All XP checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
