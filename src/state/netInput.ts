// A remote seat's controls (Network play 03). Pure: no Phaser import. A joiner sends each seat's controls as data; the host validates every
// message before it is used and reads a remote seat as a device like any other. Nothing here is trusted: the sender comes from the relay's tag,
// a frame names its seat only by its place among the sender's own seats, and only the gameplay buttons are known.
import { STICK_DEAD_ZONE } from "../config/input";
import { CONTROLS_SEND_MS, REMOTE_STALE_MS } from "../config/net";
import { length, type Vec2 } from "./movement";

// The only buttons a remote seat sends. The menu, confirm, cancel and tab buttons are never read from a joiner: its menus are slice 05's.
export const CONTROL_BUTTONS = ["attack", "skill"] as const;
export type ControlButton = (typeof CONTROL_BUTTONS)[number];

export const MAX_CONTROL_FRAMES = 4;
export const MAX_CONTROL_NAMES = 8;

// One seat's controls as the host reads them. `index` is the seat's place among the sender's seats, from 0.
export interface ControlsFrame {
  index: number;
  move: Vec2;
  // A unit direction, or null at rest.
  aim: Vec2 | null;
  down: ControlButton[];
  pressed: ControlButton[];
}

const NEUTRAL: Vec2 = { x: 0, y: 0 };

function unitNames(value: unknown): ControlButton[] | null {
  if (!Array.isArray(value) || value.length > MAX_CONTROL_NAMES) {
    return null;
  }
  // A name that is not a known button is dropped, and the rest are kept once each.
  return CONTROL_BUTTONS.filter((b) => value.includes(b));
}

function pair(value: unknown): Vec2 | null {
  if (!Array.isArray(value) || value.length !== 2) {
    return null;
  }
  const [x, y] = value;
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

// A stick clamped to the unit range: each axis to -1..1, then the vector to length 1.
export function clampStick(v: Vec2): Vec2 {
  const x = Math.max(-1, Math.min(1, v.x));
  const y = Math.max(-1, Math.min(1, v.y));
  const len = length({ x, y });
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

// An aim stick as a unit direction, or null below the dead zone.
export function aimDirection(v: Vec2): Vec2 | null {
  const c = clampStick(v);
  const len = length(c);
  return len < STICK_DEAD_ZONE ? null : { x: c.x / len, y: c.y / len };
}

// What a joiner's `controls` message holds, checked for a sender with `seatCount` seats: the frames that are valid, one per seat (the last
// wins), or null when the message is not a controls message at all. A frame that is not valid is left out, and the rest are still read.
export function validateControls(payload: unknown, seatCount: number): ControlsFrame[] | null {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload) || (payload as { kind?: unknown }).kind !== "controls") {
    return null;
  }
  const raw = (payload as { frames?: unknown }).frames;
  if (!Array.isArray(raw)) {
    return null;
  }
  const byIndex = new Map<number, ControlsFrame>();
  for (const item of raw.slice(0, MAX_CONTROL_FRAMES)) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const f = item as Record<string, unknown>;
    const move = pair(f.move);
    const aim = f.aim === null ? null : pair(f.aim);
    const down = unitNames(f.down);
    const pressed = unitNames(f.pressed);
    if (typeof f.index !== "number" || !Number.isInteger(f.index) || f.index < 0 || f.index >= seatCount || move === null || (f.aim !== null && aim === null) || down === null || pressed === null) {
      continue;
    }
    byIndex.set(f.index, { index: f.index, move: clampStick(move), aim: aim === null ? null : aimDirection(aim), down, pressed });
  }
  return [...byIndex.values()];
}

// The play message, for the generated reference (REQ-CTRL-7). It rides as the `payload` of the relay's `message` frame.
export const CONTROLS_MESSAGE_DOCS: readonly { direction: string; kind: string; fields: string; note: string }[] = [
  {
    direction: "joiner to host",
    kind: "`controls`",
    fields: "frames",
    note: `One message every ${CONTROLS_SEND_MS} ms while the game is played, holding a frame for each of the joiner's seats that has a device and is locked: \`{index, move, aim, down, pressed}\`. \`index\` is the seat's place among the joiner's seats (from 0), \`move\` is \`[x, y]\`, \`aim\` is \`[x, y]\` or \`null\`, and \`down\` and \`pressed\` list buttons held and pressed since the last message. The host takes the sender from the relay's tag and reads at most ${MAX_CONTROL_FRAMES} frames, one per seat, with at most ${MAX_CONTROL_NAMES} names a list. Only \`attack\` and \`skill\` are known: any other name, every menu button included, is dropped. Sticks are clamped to length 1, and an aim below the stick dead zone is \`null\`. A frame that is not valid is ignored: one with a list of more than ${MAX_CONTROL_NAMES} names, or with \`aim\` left out (it is \`null\` at rest), is not valid. A seat silent for ${REMOTE_STALE_MS} ms is held at neutral. The message carries nothing about the game.`,
  },
];

// ---- The joiner's side ----

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

// One seat's frame as a joiner sends it: numbers to two places, and only the gameplay buttons.
export function controlsFrame(index: number, move: Vec2, aim: Vec2 | null, down: Iterable<string>, pressed: Iterable<string>): object {
  const known = (names: Iterable<string>): string[] => {
    const set = new Set(names);
    return CONTROL_BUTTONS.filter((b) => set.has(b));
  };
  return { index, move: [round(move.x), round(move.y)], aim: aim === null ? null : [round(aim.x), round(aim.y)], down: known(down), pressed: known(pressed) };
}

export function controlsMessage(frames: readonly object[]): object {
  return { kind: "controls", frames };
}

// Presses kept from every frame until the next send, per seat, so a press shorter than a send tick is not lost.
export class PressKeeper {
  private readonly held = new Map<number, Set<ControlButton>>();

  note(index: number, pressed: Iterable<string>): void {
    const set = this.held.get(index) ?? new Set<ControlButton>();
    const names = new Set(pressed);
    for (const b of CONTROL_BUTTONS) {
      if (names.has(b)) {
        set.add(b);
      }
    }
    this.held.set(index, set);
  }

  take(index: number): ControlButton[] {
    const out = [...(this.held.get(index) ?? [])];
    this.held.delete(index);
    return out;
  }
}

// ---- The host's store of remote seats' controls ----

// What a remote seat reads as this frame: the same fields a local device's frame has, and no pointer.
export interface RemoteReading {
  move: Vec2;
  stickAim: Vec2 | null;
  down: ReadonlySet<ControlButton>;
  pressed: ReadonlySet<ControlButton>;
}

interface Held {
  move: Vec2;
  aim: Vec2 | null;
  down: ControlButton[];
  // Presses from every message since the last read, kept so a press is read once whatever the rate.
  pending: Set<ControlButton>;
  at: number;
}

// The latest controls of each remote seat, by the relay's seat number. A seat is known from the moment it joins, and reads as neutral until it
// has sent something and again once it has been silent for REMOTE_STALE_MS or has left. Time comes in as an argument.
export class RemoteInputs {
  private readonly seats = new Map<number, Held>();

  ensure(seat: number): void {
    if (!this.seats.has(seat)) {
      this.seats.set(seat, { move: NEUTRAL, aim: null, down: [], pending: new Set(), at: -Infinity });
    }
  }

  forget(seat: number): void {
    this.seats.delete(seat);
  }

  clear(): void {
    this.seats.clear();
  }

  known(): number[] {
    return [...this.seats.keys()].sort((a, b) => a - b);
  }

  // A validated frame for a seat. A seat the store does not know (one that has left) is not created by a late message.
  ingest(seat: number, frame: ControlsFrame, nowMs: number): void {
    const held = this.seats.get(seat);
    if (!held) {
      return;
    }
    held.move = frame.move;
    held.aim = frame.aim;
    held.down = frame.down;
    frame.pressed.forEach((b) => held.pending.add(b));
    held.at = nowMs;
  }

  // The seat's controls this frame. Presses are given once, and a silent seat reads as neutral with its presses cleared.
  read(seat: number, nowMs: number): RemoteReading | null {
    const held = this.seats.get(seat);
    if (!held) {
      return null;
    }
    if (nowMs - held.at >= REMOTE_STALE_MS) {
      held.pending.clear();
      return { move: NEUTRAL, stickAim: null, down: new Set(), pressed: new Set() };
    }
    const reading: RemoteReading = { move: held.move, stickAim: held.aim, down: new Set(held.down), pressed: new Set(held.pending) };
    held.pending.clear();
    return reading;
  }
}
