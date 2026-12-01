// The group phase (Academy and Trials 07, REQ-81, REQ-82; Academy and Trials 08, REQ-83; Academy and Trials 12,
// REQ-90, REQ-92, REQ-93): every joined whelp
// is in the same phase at once. Plain state, no Phaser import, so the whole state machine is testable without a scene.
import { stepRow } from "./menu";

// "results" and "failed" sit between a Trial's end and the return to the Academy (Academy and Trials 12): play stops
// while either screen shows.
export type GroupPhase = "academy" | "trialSelect" | "countdown" | "trial" | "results" | "failed";

// True once every joined whelp is ready, opening the Trial select menu (REQ-81). An empty list is never ready;
// the game always has at least one joined whelp once it is running.
export function allWhelpsReady(ready: readonly boolean[]): boolean {
  return ready.length > 0 && ready.every((r) => r);
}

// One joined device's presses the Trial select menu reads this frame (REQ-82). `clickRow` is the row a mouse
// click landed on this frame, or null: only the keyboard device's frame ever carries one (controls-standard
// REQ-7), and it picks that row at once rather than just moving the cursor to it.
export interface TrialSelectPresses {
  up: boolean;
  down: boolean;
  confirm: boolean;
  cancel: boolean;
  clickRow: number | null;
}

// What one frame of every joined device's presses does to the shared cursor and the menu (REQ-82).
export interface TrialSelectStep {
  cursor: number;
  // Index into `presses` of the device that picked the Trial under the cursor this frame, or null.
  pickedDevice: number | null;
  // Index into `presses` of the device that canceled this frame, or null.
  canceledDevice: number | null;
}

// Steps the shared cursor and finds this frame's pick or cancel, applying every device's presses in device
// order (edge case: two devices moving the cursor the same frame apply one after the other, not at once).
// A click moves the cursor straight to its row. A cancel, checked first across every device, always wins a
// cancel/confirm race in the same frame: the menu closes before any pick is read. Among confirms (or clicks,
// which count as a confirm on their own row) the first device in order picks (edge case: two devices confirming
// the same frame both target the same row, since the cursor is shared, so only who goes first matters).
export function stepTrialSelect(
  cursor: number,
  trialCount: number,
  presses: readonly TrialSelectPresses[],
): TrialSelectStep {
  let next = cursor;
  for (const p of presses) {
    if (p.clickRow !== null) {
      next = p.clickRow;
    }
    if (p.up) {
      next = stepRow(next, trialCount, -1);
    }
    if (p.down) {
      next = stepRow(next, trialCount, 1);
    }
  }
  const canceledDevice = presses.findIndex((p) => p.cancel);
  const pickedIndex = canceledDevice >= 0 ? -1 : presses.findIndex((p) => p.confirm || p.clickRow !== null);
  return {
    cursor: next,
    canceledDevice: canceledDevice >= 0 ? canceledDevice : null,
    pickedDevice: pickedIndex >= 0 ? pickedIndex : null,
  };
}

// One joined device's presses the Countdown phase reads this frame (Academy and Trials 08, REQ-83). Only
// cancel matters: a confirm, or anything else, does nothing while the countdown runs.
export interface CountdownPresses {
  cancel: boolean;
}

// What one frame of the Countdown phase does to its timer (REQ-83).
export interface CountdownStep {
  secondsLeft: number;
  // True on the frame the countdown runs out, so the caller starts the Trial once (the model is
  // `tickRespawn()`'s `due`).
  due: boolean;
  // Index into `presses` of the device that canceled this frame, or null.
  canceledDevice: number | null;
}

// Steps the Countdown phase by one frame (REQ-83). A cancel from any joined device wins over the timer, even
// on the frame that would otherwise finish it, and returns to Trial select without starting the Trial. The
// timer never goes below zero, the same clamp `tickRespawn()` uses.
export function stepCountdown(secondsLeft: number, dtSec: number, presses: readonly CountdownPresses[]): CountdownStep {
  const canceledDevice = presses.findIndex((p) => p.cancel);
  if (canceledDevice >= 0) {
    return { secondsLeft, due: false, canceledDevice };
  }
  const left = Math.max(0, secondsLeft - dtSec);
  return { secondsLeft: left, due: left <= 0, canceledDevice: null };
}

// The device, as an index into `confirms`, whose confirm dismisses the results or failure screen this frame, or null
// (Academy and Trials 12, REQ-93). Any joined device may dismiss it; the first in device order wins a same-frame
// tie. `confirms` holds each device's confirm *press* this frame, not whether it is held, so a confirm held down
// from the fight does not dismiss the screen the moment it opens (edge case). A device that is unplugged reads as
// no press, so the others can still dismiss it.
export function resultsDismissedBy(confirms: readonly boolean[]): number | null {
  const i = confirms.findIndex((c) => c);
  return i >= 0 ? i : null;
}
