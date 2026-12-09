// Saving and resuming a session (Persistence 02): when the group's game is saved, the record built from the party and the shared
// state, the saved list's rows and its cursor, the lobby's seat claims for a resume, and the party and shared state a record
// becomes. Plain functions with no Phaser or browser import, so every rule runs under the Node tests.
import { WHELP_COLORS } from "../config/players";
import { DEFAULT_DIFFICULTY } from "../config/save";
import { findClan } from "./clans";
import type { GroupPhase } from "./phase";
import { DeviceId } from "./players";
import type { Party } from "./party";
import { memberFromCharacter } from "./characters";
import type { PartyMember } from "./party";
import { CharacterRecord, Checked, checkName, fromWhelpState, seatRecord, SessionRecord, sessionRecord, shopFromRecord } from "./save";
import type { Shop } from "./shop";

// What a running game knows of its saved session: the record it saves to, and the name the list shows. Missing until the first save.
export interface SessionInfo {
  id: string;
  name: string;
  difficulty: string;
}

// REQ-PER-6: the group's state is saved in the Academy, and never in a Trial. The Trial select is still the Academy; the countdown, the
// Trial and the results are not (the results screen has not yet applied the run's completion, so it is saved on return instead).
export function canSaveIn(phase: GroupPhase): boolean {
  return phase === "academy" || phase === "trialSelect";
}

function twoDigits(n: number): string {
  return String(n).padStart(2, "0");
}

// "2026-12-02 14:05", in the player's own time zone.
export function timeText(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())} ${twoDigits(d.getHours())}:${twoDigits(d.getMinutes())}`;
}

// A new session's identity: an id that cannot clash (the time and a random part, both injected) and a name the player can change.
export function newSessionInfo(now: number, random: number): SessionInfo {
  const part = Math.floor(random * 36 ** 6).toString(36).padStart(6, "0");
  return { id: `s-${now.toString(36)}-${part}`, name: `Game ${timeText(now)}`, difficulty: DEFAULT_DIFFICULTY };
}

// REQ-PER-6: the record to save, from the party and the shared state. Each seat is saved as its member is (a guest, until characters).
export function buildSession(info: SessionInfo, now: number, party: Party, completed: ReadonlySet<string>, seen: ReadonlySet<string>, shop: Shop): SessionRecord {
  return sessionRecord(info.id, info.name, now, completed, seen, shop, party.map((m) => seatRecord(m, m.characterId)), info.difficulty);
}

// REQ-PER-10: a saved session under a new name, or the reason the name is refused. Its saved time is not changed by a rename.
export function renamed(record: SessionRecord, name: string): Checked<SessionRecord> {
  const c = checkName(name.trim());
  return c.ok ? { ok: true, record: { ...record, name: c.record } } : c;
}

// REQ-PER-7: newest first.
export function newestFirst(records: readonly SessionRecord[]): SessionRecord[] {
  return [...records].sort((a, b) => b.savedAt - a.savedAt);
}

// A list row's two parts: the name, and what it holds ("2 seats: Drone, Mystic  saved 2026-12-02 14:05"). The start screen shows them in two columns.
export function sessionRowParts(record: SessionRecord): { name: string; detail: string } {
  const clans = record.seats.map((s) => findClan(s.clan).name).join(", ");
  const n = record.seats.length;
  return { name: record.name, detail: `${n} ${n === 1 ? "seat" : "seats"}: ${clans}  saved ${timeText(record.savedAt)}` };
}

// A list row as one line: "Friday group  2 seats: Drone, Mystic  saved 2026-12-02 14:05".
export function sessionRowText(record: SessionRecord): string {
  const { name, detail } = sessionRowParts(record);
  return `${name}  ${detail}`;
}

// ---- The saved list on the start screen ----

export type StartMode = "list" | "delete";

// The cursor is on row 0 (New game) or row n (the n-th saved session, from 1).
export interface StartState {
  cursor: number;
  mode: StartMode;
}

export type StartAction = { kind: "new" } | { kind: "resume" | "rename" | "delete"; index: number };

export interface StartPresses {
  has(action: string): boolean;
}

export const START_STATE: StartState = { cursor: 0, mode: "list" };

// One frame of the saved list (REQ-PER-7, 10). Up and down move the cursor, wrapping. Confirm starts a new game on row 0 and resumes the
// saved session under the cursor otherwise. The previous-tab press renames it and the next-tab press starts a delete, which asks first: confirm
// deletes and cancel backs out. `saved` is how many sessions are listed. The action's `index` is into the saved list.
export function stepStart(state: StartState, pressed: StartPresses, saved: number): { state: StartState; action: StartAction | null } {
  const rows = saved + 1;
  const cursor = Math.min(state.cursor, rows - 1);
  const onSave = cursor > 0;
  if (state.mode === "delete") {
    if (pressed.has("confirm") && onSave) {
      return { state: { cursor: Math.min(cursor, saved - 1), mode: "list" }, action: { kind: "delete", index: cursor - 1 } };
    }
    return { state: { cursor, mode: pressed.has("cancel") ? "list" : "delete" }, action: null };
  }
  if (pressed.has("confirm")) {
    return { state: { cursor, mode: "list" }, action: onSave ? { kind: "resume", index: cursor - 1 } : { kind: "new" } };
  }
  if (onSave && pressed.has("tabPrev")) {
    return { state: { cursor, mode: "list" }, action: { kind: "rename", index: cursor - 1 } };
  }
  if (onSave && pressed.has("tabNext")) {
    return { state: { cursor, mode: "delete" }, action: null };
  }
  const step = (pressed.has("down") ? 1 : 0) - (pressed.has("up") ? 1 : 0);
  return { state: { cursor: (cursor + step + rows) % rows, mode: "list" }, action: null };
}

// The rows of a long list that are shown: `size` of them, holding the cursor, as near the middle as the ends allow. A list that fits is all shown.
export function visibleWindow(cursor: number, total: number, size: number): { start: number; end: number } {
  const n = Math.max(1, Math.min(size, total));
  const start = Math.max(0, Math.min(cursor - Math.floor(n / 2), total - n));
  return { start, end: start + n };
}

// REQ-TRD-2 (touch-rename-delete): the rename and delete buttons show when a saved game is under the cursor and no delete is asking.
export function startListActions(state: StartState, saved: number): boolean {
  return state.mode === "list" && state.cursor >= 1 && state.cursor <= saved;
}

// REQ-TRD-4: the start screen's hint for rename and delete, naming the buttons on touch and the keys elsewhere.
export function startListHint(touch: boolean): string {
  return touch ? "On a saved game: RENAME renames it, DELETE deletes it" : "On a saved game: the previous-tab button renames it (Q, LB), the next-tab button deletes it (R, RB)";
}

// ---- Seats waiting in the lobby ----

// Which device holds each saved seat (null while it waits), and where each device that has joined the choosing is looking.
export interface ClaimState {
  claims: (DeviceId | null)[];
  cursors: Record<DeviceId, number>;
}

export function newClaims(seats: number): ClaimState {
  return { claims: Array.from({ length: seats }, () => null), cursors: {} };
}

function nextFree(claims: readonly (DeviceId | null)[], from: number, step: 1 | -1): number {
  for (let k = 0; k < claims.length; k++) {
    const i = (((from + step * k) % claims.length) + claims.length) % claims.length;
    if (claims[i] === null) {
      return i;
    }
  }
  return -1;
}

// REQ-PER-8: one frame of one device choosing its seat. A device joins the choosing with confirm and looks at the first free seat, and that
// press is not also a claim. Left and right move to the next free seat, and confirm claims the one it looks at. A device that holds a seat
// gives it up with cancel. Pure: returns the new state and leaves the old one as it was.
export function stepClaim(state: ClaimState, device: DeviceId, pressed: StartPresses): ClaimState {
  const claims = [...state.claims];
  const cursors = { ...state.cursors };
  const held = claims.indexOf(device);
  if (held >= 0) {
    if (pressed.has("cancel")) {
      claims[held] = null;
    }
    return { claims, cursors };
  }
  if (!(device in cursors)) {
    const first = nextFree(claims, 0, 1);
    if (pressed.has("confirm") && first >= 0) {
      cursors[device] = first;
    }
    return { claims, cursors };
  }
  let at = claims[cursors[device]] === null ? cursors[device] : nextFree(claims, cursors[device], 1);
  if (pressed.has("confirm") && at >= 0) {
    claims[at] = device;
    return { claims, cursors };
  }
  const step = (pressed.has("right") ? 1 : 0) - (pressed.has("left") ? 1 : 0);
  if (step !== 0 && at >= 0) {
    at = nextFree(claims, at + step, step as 1 | -1);
  }
  cursors[device] = Math.max(at, 0);
  return { claims, cursors };
}

// A joystick unplugged in the lobby gives up its seat and its place in the choosing.
export function dropDevice(state: ClaimState, device: DeviceId): ClaimState {
  const { [device]: _gone, ...cursors } = state.cursors;
  return { claims: state.claims.map((d) => (d === device ? null : d)), cursors };
}

// REQ-PER-8: the game starts when every saved seat has a device.
export function allClaimed(state: ClaimState): boolean {
  return state.claims.length > 0 && state.claims.every((d) => d !== null);
}

// ---- Resuming ----

export type Resumed =
  | { ok: true; seats: (PartyMember | null)[]; completed: Set<string>; seen: Set<string>; shop: Shop; info: SessionInfo }
  | { ok: false; message: string };

// REQ-PER-9, REQ-PER-18: the seats and shared state a checked record becomes, each seat taken by the device that claimed it. A guest's member
// is as saved. A seat that plays a character takes the character as it is stored now (levelled in another game, say), in the seat's join colour.
// A seat whose character is gone is null, for the lobby to ask for a character or a guest. The game still starts.
export function resumeSession(record: SessionRecord, devices: readonly (DeviceId | null)[], characters: readonly CharacterRecord[] = []): Resumed {
  if (devices.length !== record.seats.length || devices.some((d) => d === null)) {
    return { ok: false, message: "Every seat needs a device before the game starts." };
  }
  const seats = record.seats.map((seat, i): PartyMember | null => {
    if (seat.member) {
      return { device: devices[i]!, color: WHELP_COLORS[seat.colorIndex], clan: seat.clan, ...fromWhelpState(seat.member, seat.clan) };
    }
    const character = characters.find((c) => c.id === seat.characterId);
    return character ? memberFromCharacter(character, devices[i]!, seat.colorIndex) : null;
  });
  return {
    ok: true,
    seats,
    completed: new Set(record.completed),
    seen: new Set(record.seen),
    shop: shopFromRecord(record.shop),
    info: { id: record.id, name: record.name, difficulty: record.difficulty },
  };
}
