// The mode screen and the host setup (Network play 02a, REQ-JOIN-1, 4). Pure: no Phaser import.
import { HOST_SEATS_MAX, HOST_SEATS_MIN } from "../config/net";

export type ModeChoice = "same" | "host" | "join";
export const MODE_CHOICES: readonly { choice: ModeChoice; label: string }[] = [
  { choice: "same", label: "Same screen" },
  { choice: "host", label: "Host a session" },
  { choice: "join", label: "Join a session" },
];

export interface Presses {
  has(action: string): boolean;
}

// One frame of the mode screen: up and down move the cursor (wrapping), confirm takes the choice.
export function stepMode(cursor: number, pressed: Presses): { cursor: number; choice: ModeChoice | null } {
  const n = MODE_CHOICES.length;
  const at = Math.min(cursor, n - 1);
  if (pressed.has("confirm")) {
    return { cursor: at, choice: MODE_CHOICES[at].choice };
  }
  const step = (pressed.has("down") ? 1 : 0) - (pressed.has("up") ? 1 : 0);
  return { cursor: (at + step + n) % n, choice: null };
}

// The host setup's rows: how many seats are played on this screen, Create, Back.
export const HOST_SEATS_ROW = 0;
export const HOST_CREATE_ROW = 1;
export const HOST_BACK_ROW = 2;
const HOST_ROWS = 3;

export interface HostSetup {
  cursor: number;
  seats: number;
}
export type HostAction = "create" | "back" | null;

export const HOST_SETUP: HostSetup = { cursor: HOST_CREATE_ROW, seats: HOST_SEATS_MIN };

export function stepHostSetup(state: HostSetup, pressed: Presses): { state: HostSetup; action: HostAction } {
  const dy = (pressed.has("down") ? 1 : 0) - (pressed.has("up") ? 1 : 0);
  const dx = (pressed.has("right") ? 1 : 0) - (pressed.has("left") ? 1 : 0);
  let next = { ...state, cursor: (state.cursor + dy + HOST_ROWS) % HOST_ROWS };
  if (dx !== 0 && next.cursor === HOST_SEATS_ROW) {
    next = { ...next, seats: Math.max(HOST_SEATS_MIN, Math.min(HOST_SEATS_MAX, next.seats + dx)) };
  }
  if (pressed.has("confirm")) {
    if (next.cursor === HOST_CREATE_ROW) {
      return { state: next, action: "create" };
    }
    if (next.cursor === HOST_BACK_ROW) {
      return { state: next, action: "back" };
    }
    return { state: next, action: null };
  }
  return { state: next, action: pressed.has("cancel") ? "back" : null };
}
