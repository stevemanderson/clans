// The group phase (Academy and Trials 07, REQ-81, REQ-82): every joined whelp is in the same phase at once.
// Plain state, no Phaser import, so the whole state machine is testable without a scene.
import { stepRow } from "./menu";

export type GroupPhase = "academy" | "trialSelect" | "trial";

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
