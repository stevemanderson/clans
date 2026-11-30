// Checks for the group phase, the Trial select menu's shared cursor (Academy and Trials 07, REQ-81, REQ-82)
// and the Countdown phase's timer (Academy and Trials 08, REQ-83). Run with `npm test`. Pure state and config
// only, so no Phaser is loaded.
import { COUNTDOWN_SEC } from "../src/config/countdown";
import { TRIALS } from "../src/config/trials";
import { allWhelpsReady, CountdownPresses, stepCountdown, stepTrialSelect, TrialSelectPresses } from "../src/state/phase";
import { validateTrials } from "../src/state/trials";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The error message thrown by fn, or null if it did not throw.
function errorOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

const NONE: TrialSelectPresses = { up: false, down: false, confirm: false, cancel: false, clickRow: null };
function presses(p: Partial<TrialSelectPresses>): TrialSelectPresses {
  return { ...NONE, ...p };
}

// REQ-81: the menu opens only once every joined whelp is ready.
{
  check("one ready whelp (a single player) is enough", allWhelpsReady([true]));
  check("two ready whelps are enough", allWhelpsReady([true, true]));
  check("one not-ready whelp blocks the group", !allWhelpsReady([true, false]));
  check("no joined whelps is never ready", !allWhelpsReady([]));
}

// REQ-82: every joined device's up/down moves the one shared cursor, applied in device order.
{
  const step = stepTrialSelect(0, 3, [presses({ down: true }), presses({ down: true })]);
  check("two devices moving down the same frame each step once, in order", step.cursor === 2, `cursor ${step.cursor}`);
  check("no device picked when nobody confirmed", step.pickedDevice === null);
  check("no device canceled when nobody canceled", step.canceledDevice === null);

  const clamped = stepTrialSelect(2, 3, [presses({ down: true }), presses({ down: true })]);
  check("the cursor stops at the last row, like stepRow (PRD 10)", clamped.cursor === 2, `cursor ${clamped.cursor}`);

  const single = stepTrialSelect(0, 1, [presses({ down: true })]);
  check("one Trial in the list keeps the cursor on it", single.cursor === 0);
}

// REQ-82 edge case: two devices confirm the same frame; the first in device order picks.
{
  const step = stepTrialSelect(1, 3, [presses({ confirm: true }), presses({ confirm: true })]);
  check("the first device in order picks on a tie", step.pickedDevice === 0, `picked ${step.pickedDevice}`);
  check("the cursor the pick targets is unchanged by a bare confirm", step.cursor === 1);
}

// REQ-82: a cancel from any device closes the menu. Checked before confirm, so a cancel always wins a
// cancel/confirm race in the same frame.
{
  const step = stepTrialSelect(0, 3, [presses({ confirm: true }), presses({ cancel: true })]);
  check("a cancel beats a confirm from another device in the same frame", step.canceledDevice === 1, `canceled ${step.canceledDevice}`);
  check("nobody picks when a device canceled", step.pickedDevice === null);
}

// REQ-82: the keyboard device's click moves the cursor to that row and picks it at once.
{
  const step = stepTrialSelect(0, 3, [presses({ clickRow: 2 })]);
  check("a click sets the cursor to that row", step.cursor === 2);
  check("a click picks that row at once, without a separate confirm", step.pickedDevice === 0);
}

// REQ-81: the Trials list in config/trials.ts.
check("the Trials list holds the training ground", TRIALS.some((t) => t.id === "training-ground"));
check("every Trial has a name and a description", TRIALS.every((t) => t.name.trim() && t.description.trim()));
check("the Trials list passes its own startup check", errorOf(() => validateTrials()) === null);

// Bad cases: validateTrials() throws a clear error for each (Data is config, checked at startup).
{
  const dup = [
    { id: "a", name: "A", description: "d", map: TRIALS[0].map },
    { id: "a", name: "B", description: "d", map: TRIALS[0].map },
  ];
  const message = errorOf(() => validateTrials(dup));
  check("a duplicate Trial id throws", message !== null);
  check("the error names the duplicate id", (message ?? "").includes('"a"'), message ?? "no error");
}
{
  const message = errorOf(() => validateTrials([{ id: "a", name: "", description: "d", map: TRIALS[0].map }]));
  check("a Trial with no name throws", message !== null, message ?? "no error");
}
{
  const message = errorOf(() => validateTrials([{ id: "a", name: "A", description: "", map: TRIALS[0].map }]));
  check("a Trial with no description throws", message !== null, message ?? "no error");
}
check("an empty Trials list throws", errorOf(() => validateTrials([])) !== null);

// REQ-83: the Countdown phase's timer counts down from COUNTDOWN_SEC by the frame time, the way tickRespawn
// counts down a respawn timer, and ends (`due`) once, the same frame the timer runs out.
const NO_CANCEL: readonly CountdownPresses[] = [{ cancel: false }];
{
  check("the countdown config is three seconds", COUNTDOWN_SEC === 3, `${COUNTDOWN_SEC}`);

  let left = COUNTDOWN_SEC;
  let step = stepCountdown(left, 1, NO_CANCEL);
  left = step.secondsLeft;
  check("after one second, two seconds are left (shows 2 next)", left === 2, `left ${left}`);
  check("not due with time left", !step.due);

  step = stepCountdown(left, 1, NO_CANCEL);
  left = step.secondsLeft;
  check("after two seconds, one second is left (shows 1 next)", left === 1, `left ${left}`);
  check("not due with time left", !step.due);

  step = stepCountdown(left, 1, NO_CANCEL);
  left = step.secondsLeft;
  check("after three seconds, the countdown ends", left === 0, `left ${left}`);
  check("due on the frame it runs out", step.due);
  check("nobody canceled", step.canceledDevice === null);
}

// REQ-83 edge case: the timer never goes below zero (tickRespawn's clamp).
check("the timer stops at zero", stepCountdown(0.5, 1, NO_CANCEL).secondsLeft === 0);

// REQ-83: any joined device's cancel wins over the timer, even on the frame that would otherwise end it, and
// leaves the timer where it was so the caller can hand it back to Trial select unchanged.
{
  const step = stepCountdown(2, 1, [{ cancel: false }, { cancel: true }]);
  check("a cancel from any device is reported", step.canceledDevice === 1, `canceled ${step.canceledDevice}`);
  check("a cancel is never due", !step.due);
  check("a cancel leaves the timer where it was", step.secondsLeft === 2, `left ${step.secondsLeft}`);
}
{
  const step = stepCountdown(0.5, 1, [{ cancel: true }]);
  check("a cancel on the frame that would otherwise end the countdown still cancels, not ends", step.canceledDevice === 0 && !step.due);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All phase checks passed");
