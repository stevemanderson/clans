// Checks for the Trial timer and the wipe rule (Academy and Trials 11, REQ-89, REQ-98), and the XP each player
// gained in the run (Academy and Trials 12, REQ-90, REQ-92, REQ-93). Run with `npm test`. Pure
// state only, so no Phaser is loaded.
import { createRunXp, formatTrialTime, grantRunXp, groupWiped, runSummary, tickTrialTimer, trialOutcome } from "../src/state/trialRun";
import { createWhelpStats } from "../src/state/whelpStats";
import { LEVEL_XP_THRESHOLDS, WHELP_MAX_LEVEL, XP_PER_DEFEAT } from "../src/config/xp";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// REQ-89: the timer starts at zero, counts frame time, and holds while paused.
{
  check("a new timer shows 0:00", formatTrialTime(0) === "0:00");
  let t = 0;
  for (let i = 0; i < 60; i++) {
    t = tickTrialTimer(t, 1 / 60);
  }
  check("sixty 1/60 s frames make one second", Math.abs(t - 1) < 1e-9, `t ${t}`);
  check("one second shows 0:01", formatTrialTime(t + 1e-9) === "0:01", formatTrialTime(t + 1e-9));

  // The scene ticks the timer only on frames that play. Ten seconds of pause-menu frames are not ticked.
  const paused = (elapsed: number, frames: number, dt: number, menuOpen: boolean): number => {
    let e = elapsed;
    for (let i = 0; i < frames; i++) {
      if (!menuOpen) {
        e = tickTrialTimer(e, dt);
      }
    }
    return e;
  };
  check("ten seconds with the pause menu open leave the timer where it was", paused(5, 600, 1 / 60, true) === 5);
  check("a slow frame adds its full length, not a skipped second", tickTrialTimer(2, 0.25) === 2.25);
  check("a negative frame time adds nothing", tickTrialTimer(3, -1) === 3);
  check("a NaN frame time adds nothing", tickTrialTimer(3, NaN) === 3);
}

// REQ-89: minutes and seconds.
{
  check("59.9 s shows 0:59 (rounded down)", formatTrialTime(59.9) === "0:59", formatTrialTime(59.9));
  check("65 s shows 1:05", formatTrialTime(65) === "1:05", formatTrialTime(65));
  check("750 s shows 12:30", formatTrialTime(750) === "12:30", formatTrialTime(750));
  check("an hour shows 60:00", formatTrialTime(3600) === "60:00", formatTrialTime(3600));
}

// REQ-98: every joined whelp down at the same moment is a wipe.
{
  check("a single player down is a wipe", groupWiped([true]));
  check("a single player up is not", !groupWiped([false]));
  check("both of two down at once is a wipe", groupWiped([true, true]));
  check("one of two down is not a wipe", !groupWiped([true, false]));
  check("whelp 1 respawned before whelp 2 fell is not a wipe", !groupWiped([false, true]));
  check("four down, including an unplugged joystick's whelp, is a wipe", groupWiped([true, true, true, true]));
  check("no joined whelps is never a wipe", !groupWiped([]));
}

// REQ-98 with REQ-87: the outcome, with completion winning a same-frame tie.
{
  check("goals met and no wipe completes", trialOutcome(true, false) === "complete");
  check("a wipe with goals unmet fails", trialOutcome(false, true) === "failed");
  check("goals met in the same frame as a wipe complete", trialOutcome(true, true) === "complete");
  check("neither goes on", trialOutcome(false, false) === null);
}

// Academy and Trials 12, REQ-90: each player's XP in the run starts at 0 and counts what that player's whelp gained.
{
  const runXp = createRunXp(2);
  check("every player starts the run at 0 XP gained", runXp.length === 2 && runXp.every((x) => x === 0));
  const p1 = createWhelpStats();
  const p2 = createWhelpStats();
  for (let i = 0; i < 3; i++) grantRunXp(runXp, 0, p1, XP_PER_DEFEAT);
  grantRunXp(runXp, 1, p2, XP_PER_DEFEAT);
  check("three defeats count three rewards for player 1", runXp[0] === 3 * XP_PER_DEFEAT, `${runXp[0]}`);
  check("one defeat counts one reward for player 2", runXp[1] === XP_PER_DEFEAT, `${runXp[1]}`);
  check("an empty party has no counts", createRunXp(0).length === 0);
}

// REQ-90: XP that takes the whelp over a level threshold is still counted in full.
{
  const runXp = createRunXp(1);
  const stats = createWhelpStats();
  stats.xp = LEVEL_XP_THRESHOLDS[2] - 5;
  const reached = grantRunXp(runXp, 0, stats, XP_PER_DEFEAT);
  check("the reward crosses the level 2 threshold", reached.length === 1 && reached[0] === 2, `${reached}`);
  check("the whole reward is counted across the level-up", runXp[0] === XP_PER_DEFEAT, `${runXp[0]}`);
}

// REQ-90: XP discarded at the level cap is not gained, so it is not counted.
{
  const runXp = createRunXp(1);
  const stats = createWhelpStats();
  stats.level = WHELP_MAX_LEVEL;
  stats.xp = LEVEL_XP_THRESHOLDS[WHELP_MAX_LEVEL];
  grantRunXp(runXp, 0, stats, XP_PER_DEFEAT);
  check("a whelp at the cap gains no XP in the run", runXp[0] === 0, `${runXp[0]}`);
}

// REQ-90, REQ-92: the screen text for each outcome; a player who gained nothing shows 0.
{
  const done = runSummary("Training ground", "complete", 65.4, [30, 10]);
  check("the results screen names the Trial", done.trialName === "Training ground");
  check("the results screen says Trial complete", done.heading === "Trial complete");
  check("the results screen shows the time", done.time === "Time 1:05", done.time);
  check(
    "the results screen shows each player's XP",
    done.players.length === 2 && done.players[0] === "Player 1  +30 XP" && done.players[1] === "Player 2  +10 XP",
    done.players.join(" / "),
  );
  const failed = runSummary("Training ground", "failed", 12, [0]);
  check("the failure screen says Trial failed", failed.heading === "Trial failed");
  check("the failure screen shows the time", failed.time === "Time 0:12", failed.time);
  check("a player who gained no XP shows 0", failed.players[0] === "Player 1  +0 XP", failed.players[0]);
}

// Shop 03, REQ-109: "The shop has new stock" shows only on a completed Trial whose restock added something.
{
  check("a restocked completion says the shop has new stock", runSummary("T", "complete", 1, [0], [], true).shopLine === "The shop has new stock");
  check("a completion that added nothing shows no shop line", runSummary("T", "complete", 1, [0], [], false).shopLine === "");
  check("a failure shows no shop line", runSummary("T", "failed", 1, [0], [], true).shopLine === "");
  check("a summary given no restock flag shows no shop line", runSummary("T", "complete", 1, [0]).shopLine === "");
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All trial run checks passed.");
