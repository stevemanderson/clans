// The Trial timer and the wipe rule (Academy and Trials 11, REQ-89, REQ-98). Pure functions with no Phaser import,
// so the run's clock and its end can be checked without a scene.

// Adds one play frame to the Trial timer (REQ-89). It counts frame time, so a slow frame adds its full length
// rather than skipping a second, and nothing is added while Phaser's loop is stopped (a hidden tab). The caller
// ticks it only on frames that play, so the pause menu freezes it. A negative or non-numeric frame time adds
// nothing, so one bad frame can't turn the clock into NaN for the rest of the run.
export function tickTrialTimer(elapsedSec: number, dtSec: number): number {
  return dtSec > 0 ? elapsedSec + dtSec : elapsedSec;
}

// The timer as shown on screen (REQ-89): whole minutes and seconds, e.g. "0:00", "1:05", "12:30". Seconds are
// rounded down, so the display never runs ahead of the clock.
export function formatTrialTime(elapsedSec: number): string {
  const whole = Math.max(0, Math.floor(elapsedSec));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

// True when every joined whelp is down at the same moment (REQ-98): one flag per joined whelp, whether or not its
// device is connected. A single player is wiped as soon as their whelp is down. No whelps is never a wipe.
export function groupWiped(down: readonly boolean[]): boolean {
  return down.length > 0 && down.every((d) => d);
}

export type TrialOutcome = "complete" | "failed";

// How a Trial ends this frame, or null while it goes on (REQ-87, REQ-98). Checked once a frame, after the frame's
// defeats are settled. Goals met in the same frame as a wipe complete the Trial: completion wins.
export function trialOutcome(goalsMet: boolean, wiped: boolean): TrialOutcome | null {
  if (goalsMet) {
    return "complete";
  }
  return wiped ? "failed" : null;
}
