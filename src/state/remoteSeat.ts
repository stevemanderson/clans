// A seat on another screen in the lobby (Network play 02b). Pure: no Phaser import. A joiner steps its own seats (a guest: a sex, then a clan,
// then locked) and sends the choice as data. The host checks every message against the same tables and keeps what is valid, and sends each
// joiner the lobby as lines of text to draw. Nothing here is trusted: a message names a seat by its place among the sender's own seats, and
// the host takes the sender from the relay's tag, never from a field.
import { CLANS } from "../config/clans";
import { SEXES, type Sex } from "../config/sex";
import { MAX_SEATS } from "../relay/core";
import type { SeatPresses, SeatState } from "./characters";
import { stepSeat } from "./characters";

// A remote seat is a guest: no saved character, no new one. It is a seat's own stages, so the same text and look apply.
export type RemoteSeat =
  | { stage: "sex"; sexIndex: number; make: false }
  | { stage: "clan"; clanIndex: number; make: null; sex: Sex }
  | { stage: "ready"; characterId: null; clanIndex: number; sex: Sex };

export const NEW_REMOTE_SEAT: RemoteSeat = { stage: "sex", sexIndex: 0, make: false };

export function isLocked(seat: RemoteSeat | null | undefined): boolean {
  return seat?.stage === "ready";
}

// One frame of a joiner's seat: the guest path of the seat's own steps (REQ-SEAT-2). Cancel on the first choice stays there (the scene lets
// the device give the seat up), and a locked seat unlocks back to its clan choice. Anything the guest path does not have (a character, a
// name, a delete) is not taken.
export function stepRemoteSeat(seat: RemoteSeat, pressed: SeatPresses): RemoteSeat {
  if (seat.stage === "ready") {
    return pressed.has("cancel") ? { stage: "clan", clanIndex: seat.clanIndex, make: null, sex: seat.sex } : seat;
  }
  const step = stepSeat(seat as SeatState, pressed, []);
  const next = step.seat;
  if (step.effect !== null || (next.stage !== "sex" && next.stage !== "clan" && next.stage !== "ready")) {
    return seat;
  }
  if ((next.stage === "sex" && next.make) || (next.stage === "clan" && next.make !== null) || (next.stage === "ready" && next.characterId !== null)) {
    return seat;
  }
  return next as RemoteSeat;
}

function wholeIn(value: unknown, count: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < count;
}

// A seat as a joiner sent it, rebuilt from the fields the host knows, or null when any of them is not valid. Fields the host does not know are dropped.
export function validateRemoteSeat(value: unknown): RemoteSeat | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const v = value as Record<string, unknown>;
  if (v.stage === "sex" && wholeIn(v.sexIndex, SEXES.length)) {
    return { stage: "sex", sexIndex: v.sexIndex, make: false };
  }
  if ((v.stage === "clan" || v.stage === "ready") && wholeIn(v.clanIndex, CLANS.length) && typeof v.sex === "string" && (SEXES as readonly string[]).includes(v.sex)) {
    return v.stage === "clan"
      ? { stage: "clan", clanIndex: v.clanIndex, make: null, sex: v.sex as Sex }
      : { stage: "ready", characterId: null, clanIndex: v.clanIndex, sex: v.sex as Sex };
  }
  return null;
}

// ---- The host's table of remote seats ----

// The relay's seat number to what that seat has chosen: null while its joiner has not taken a device for it.
export type RemoteTable = Record<number, RemoteSeat | null>;
// Each joiner's seats, in the order it claimed them. The relay's `joined` frame to the host is one group.
export type Groups = readonly (readonly number[])[];

// The table for the seats that are there: a seat that has gone is dropped, and a new one waits for its first choice.
export function syncTable(table: RemoteTable, groups: Groups): RemoteTable {
  const next: RemoteTable = {};
  for (const group of groups) {
    for (const seat of group) {
      next[seat] = seat in table ? table[seat] : null;
    }
  }
  const same = Object.keys(next).length === Object.keys(table).length && Object.keys(next).every((k) => table[Number(k)] === next[Number(k)]);
  return same ? table : next;
}

// A joiner arriving or leaving, in the order the relay announced it. A seat that is freed has nothing, and one that joins starts empty, whatever
// the seat held before, so a seat freed and taken again in one frame never passes a locked choice on to its new holder.
export function applySeatsEvent(table: RemoteTable, groups: Groups, change: "joined" | "freed", seats: readonly number[]): { table: RemoteTable; groups: number[][] } {
  const kept = groups.filter((g) => !g.some((n) => seats.includes(n))).map((g) => [...g]);
  const next = change === "joined" ? [...kept, [...seats].sort((a, b) => a - b)].sort((a, b) => a[0] - b[0]) : kept;
  const cleared: RemoteTable = { ...table };
  seats.forEach((n) => delete cleared[n]);
  return { table: syncTable(cleared, next), groups: next };
}

// A joiner's message for one of its own seats: `{ kind: "seat", index, seat }`, where `index` is the seat's place among the sender's seats and
// `seat` is its choice, or null to give the seat up. `fromSeat` is the relay's tag for the sender (its first seat). A message from nobody the
// host knows, for a seat the sender does not have, with a choice that is not valid, or that changes a locked seat, changes nothing: the table
// comes back as it was (the same object).
export function applySeatMessage(table: RemoteTable, groups: Groups, fromSeat: number | null, payload: unknown): RemoteTable {
  if (fromSeat === null || payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return table;
  }
  const m = payload as Record<string, unknown>;
  const group = groups.find((g) => g[0] === fromSeat);
  if (m.kind !== "seat" || !group || typeof m.index !== "number" || !Number.isInteger(m.index) || m.index < 0 || m.index >= group.length) {
    return table;
  }
  const seat = group[m.index];
  const current = table[seat];
  if (current === undefined) {
    return table;
  }
  if (m.seat === null) {
    return current === null || isLocked(current) ? table : { ...table, [seat]: null };
  }
  const next = validateRemoteSeat(m.seat);
  // A locked seat takes only a step back to its clan choice with what it locked, so a late or forged message cannot change or clear it.
  if (next === null || (isLocked(current) && !(next.stage === "clan" && current?.stage === "ready" && next.clanIndex === current.clanIndex && next.sex === current.sex))) {
    return table;
  }
  return { ...table, [seat]: next };
}

// ---- What the host sends a joiner ----

// One seat of the lobby as a joiner draws it.
export interface LobbySlot {
  seat: number;
  kind: "local" | "remote";
  text: string;
  locked: boolean;
}
export interface LobbyView {
  slots: LobbySlot[];
}

const MAX_SLOT_TEXT = 60;

// The lobby as a joiner is sent it: plain data, nothing but text to draw and whether each seat is locked.
export function lobbyView(slots: readonly LobbySlot[]): LobbyView {
  return { slots: slots.slice(0, MAX_SEATS).map((s) => ({ ...s, text: s.text.slice(0, MAX_SLOT_TEXT) })) };
}

// What a joiner makes of a lobby message from the host (untrusted): a view, or null.
export function parseLobbyMessage(payload: unknown): LobbyView | null {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload) || (payload as { kind?: unknown }).kind !== "lobby") {
    return null;
  }
  const raw = (payload as { slots?: unknown }).slots;
  if (!Array.isArray(raw) || raw.length > MAX_SEATS) {
    return null;
  }
  const slots: LobbySlot[] = [];
  for (const s of raw) {
    if (s === null || typeof s !== "object") {
      return null;
    }
    const v = s as Record<string, unknown>;
    if (!wholeIn(v.seat, MAX_SEATS) || (v.kind !== "local" && v.kind !== "remote") || typeof v.text !== "string" || typeof v.locked !== "boolean") {
      return null;
    }
    slots.push({ seat: v.seat, kind: v.kind, text: v.text.replace(/[^\x20-\x7e]/g, "").slice(0, MAX_SLOT_TEXT), locked: v.locked });
  }
  return { slots };
}

// Who is who in the party when the game starts (Network play 04b): for each party member in order, the relay seat it is played from, or -1 for a seat on the
// host's own screen. A joiner finds its own whelps by its seats. Null when the message has none or it is not valid.
export function startedParty(payload: unknown): number[] | null {
  const party = payload !== null && typeof payload === "object" ? (payload as { party?: unknown }).party : null;
  if (!Array.isArray(party) || party.length < 1 || party.length > MAX_SEATS || !party.every((n) => typeof n === "number" && Number.isInteger(n) && n >= -1 && n < MAX_SEATS)) {
    return null;
  }
  return party as number[];
}

export function isStartedMessage(payload: unknown): boolean {
  return payload !== null && typeof payload === "object" && (payload as { kind?: unknown }).kind === "started";
}

// The lobby's own messages, for the generated reference (REQ-SEAT-7). They ride as the `payload` of the relay's `message` and `forward` frames.
export const LOBBY_MESSAGE_DOCS: readonly { direction: string; kind: string; fields: string; note: string }[] = [
  {
    direction: "joiner to host",
    kind: "`seat`",
    fields: "index, seat",
    note: "One of the joiner's own seats and its choice: `index` is the seat's place among the joiner's seats (from 0), and `seat` is `{stage, sexIndex}` for the sex choice, `{stage, clanIndex, sex}` for the clan choice and a locked seat, or `null` to give the seat up. The host knows the sender from the relay's tag and ignores a message for a seat the sender does not have, a choice that is not in the clan and sex tables, and a change to a locked seat, or giving it up (a locked seat takes only a step back to its clan choice with what it locked).",
  },
  {
    direction: "host to joiner",
    kind: "`lobby`",
    fields: "slots",
    note: "Every seat of the lobby, in seat order, as `{seat, kind, text, locked}`: plain text to draw and whether the seat is locked. Sent to a joiner whenever the lobby changes and when it first joins. A joiner draws only what it is sent for seats that are not its own.",
  },
  {
    direction: "host to joiner",
    kind: "`started`",
    fields: "party",
    note: "The host has started the game. `party` lists, for each member of the party in order, the relay seat it is played from, or -1 for a seat on the host's own screen, so a joiner knows which of the whelps it draws are its own. The session stays open, and the joiner goes to the host's world and starts sending `controls`.",
  },
];
