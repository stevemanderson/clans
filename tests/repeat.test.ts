// Checks for the menu hold-to-repeat clock (menu-hold-to-repeat REQ-1, REQ-2, REQ-7). Pure state, so no Phaser is loaded.
// Run with `npm test`.
import { MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC } from "../src/config/input";
import { RepeatClocks, stepRepeat, stepRow } from "../src/state/menu";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const DT = 1 / 60;

// Holds a direction down for `seconds`, starting from the frame after the press, and returns the times (in seconds since the
// press) of every repeat step.
function stepTimes(seconds: number, dt = DT): number[] {
  const times: number[] = [];
  let held: number | null = 0; // the press frame itself has set the clock to 0
  let t = 0;
  while (t < seconds - 1e-9) {
    t += dt;
    const next = stepRepeat(held, true, dt, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
    held = next.heldSec;
    if (next.step) times.push(t);
  }
  return times;
}

// REQ-1: nothing before the delay, then one step as the delay passes, then a steady run.
{
  const times = stepTimes(1);
  check("no repeat before the delay", times.every((t) => t >= MENU_REPEAT_DELAY_SEC - 1e-9), times.slice(0, 2).join(","));
  check("the first repeat comes as the delay passes", times.length > 0 && times[0] - MENU_REPEAT_DELAY_SEC < DT + 1e-9, `${times[0]}`);
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  check("repeats follow at about the interval", gaps.length > 0 && gaps.every((g) => Math.abs(g - MENU_REPEAT_INTERVAL_SEC) <= DT + 1e-9), gaps.map((g) => g.toFixed(3)).join(","));
  const expected = Math.floor((1 - MENU_REPEAT_DELAY_SEC) / MENU_REPEAT_INTERVAL_SEC) + 1;
  check("a one second hold repeats the expected number of times", Math.abs(times.length - expected) <= 1, `${times.length}, expected about ${expected}`);
}

// REQ-2: letting go stops it at once and clears the clock; a new hold starts over with the delay.
{
  const release = stepRepeat(0.5, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  check("release gives no step and clears the clock", !release.step && release.heldSec === null);
  const fresh = stepRepeat(null, true, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  check("a hold with no clock starts at zero with no step", !fresh.step && fresh.heldSec === 0);
}

// Edge: a frame longer than the interval gives one step, not several.
{
  const long = stepRepeat(MENU_REPEAT_DELAY_SEC + 0.01, true, 1, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  check("a hitch longer than the interval gives one step", long.step === true);
  const hitch = stepRepeat(0.1, true, 2, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  check("a hitch across the whole delay gives one step", hitch.step === true);
}

// REQ-7: a different delay and interval change the timing, so they are arguments and not hard-coded.
{
  let held: number | null = 0;
  let steps = 0;
  for (let i = 0; i < 50; i++) {
    const next = stepRepeat(held, true, DT, 0.5, 0.25);
    held = next.heldSec;
    if (next.step) steps++;
  }
  check("another delay and interval give another count (0.83 s holds 2 steps at delay 0.5 and interval 0.25)", steps === 2, `${steps}`);
}

// REQ-3: each key has its own clock, so two devices and two directions never share one.
{
  const clocks = new RepeatClocks();
  const step = (key: string, down: boolean, active: boolean, newPress: boolean, dt = DT): boolean =>
    clocks.step(key, down, active, newPress, dt, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  // Pad 0 presses up at once. Pad 1 presses up 0.2 s later.
  let padZero = 0;
  let padOne = 0;
  let t = 0;
  step("pad:0:up", true, true, true);
  for (let i = 0; i < 90; i++) {
    t += DT;
    const second = t >= 0.2;
    if (step("pad:0:up", true, true, false)) padZero++;
    if (second && step("pad:1:up", true, true, t < 0.2 + DT)) padOne++;
  }
  check("two devices repeat on their own clocks", padZero > padOne && padOne > 0, `pad 0: ${padZero}, pad 1: ${padOne}`);

  // Two directions on one device are independent: releasing one leaves the other running.
  const dirs = new RepeatClocks();
  dirs.step("kb:left", true, true, true, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  dirs.step("kb:right", true, true, true, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  let rightSteps = 0;
  let leftSteps = 0;
  for (let i = 0; i < 90; i++) {
    if (i < 10 ? dirs.step("kb:left", true, true, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC) : dirs.step("kb:left", false, true, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC)) leftSteps++;
    if (dirs.step("kb:right", true, true, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC)) rightSteps++;
  }
  check("releasing one direction leaves the other repeating", leftSteps === 0 && rightSteps > 3, `left ${leftSteps}, right ${rightSteps}`);
}

// A direction held from before the menu opened (or the scene started) never repeats until it is let go and pressed again.
{
  const clocks = new RepeatClocks();
  let steps = 0;
  for (let i = 0; i < 120; i++) {
    if (clocks.step("kb:down", true, i >= 30, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC)) steps++;
  }
  check("a direction held through the menu opening does not repeat", steps === 0, `${steps}`);
  clocks.step("kb:down", false, true, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  clocks.step("kb:down", true, true, true, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  for (let i = 0; i < 60; i++) {
    if (clocks.step("kb:down", true, true, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC)) steps++;
  }
  check("after a release and a new press it repeats", steps > 0, `${steps}`);
  // A menu that closes mid-hold stops the repeats, and a new menu does not resume them.
  const closing = new RepeatClocks();
  closing.step("kb:down", true, true, true, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  closing.step("kb:down", true, false, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC);
  let after = 0;
  for (let i = 0; i < 60; i++) {
    if (closing.step("kb:down", true, true, false, DT, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC)) after++;
  }
  check("a menu closing mid-hold ends the repeats", after === 0, `${after}`);
  closing.forget("kb:");
}

// REQ-5: a repeated step into the end of a list leaves the cursor where it is, so a hold never runs past the end.
{
  let row = 0;
  for (let i = 0; i < 40; i++) row = stepRow(row, 5, 1);
  check("repeated steps stop at the last row", row === 4, `${row}`);
  let top = 4;
  for (let i = 0; i < 40; i++) top = stepRow(top, 5, -1);
  check("repeated steps stop at the first row", top === 0, `${top}`);
}

// An interval of zero does not break the clock.
{
  const bad = stepRepeat(1, true, DT, MENU_REPEAT_DELAY_SEC, 0);
  check("an interval of zero still gives a number", Number.isFinite(bad.heldSec ?? NaN) && typeof bad.step === "boolean");
}

console.log(failures === 0 ? "\nAll repeat checks passed." : `\n${failures} repeat check(s) FAILED.`);
if (failures > 0) process.exitCode = 1;
