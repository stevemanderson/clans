// Checks for the Trial timer and the wipe rule (Academy and Trials 11, REQ-89, REQ-98). Run with `npm test`. Pure
// state only, so no Phaser is loaded.
import { formatTrialTime, groupWiped, tickTrialTimer, trialOutcome } from "../src/state/trialRun";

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

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All trial run checks passed.");
