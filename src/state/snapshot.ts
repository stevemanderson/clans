// The host's snapshot of the world (Network play 04a). Pure: no Phaser import. The host builds one about 20 times a second from a plain view of its game, and sends it
// to every joiner, who checks it and (in 04b) only draws it. It is plain data that survives JSON unchanged, and compact: lists are arrays of numbers and short strings,
// positions are rounded, and nothing the joiner can rebuild from the map's name is in it. A snapshot is untrusted when it arrives, so `parseSnapshot` rebuilds it from
// known fields with every count, length and number bounded.

import { SNAPSHOT_BUDGET_BYTES, SNAPSHOT_SEND_MS } from "../config/net";

export const MAX_WHELPS = 4;
export const MAX_CREATURES = 96;
export const MAX_MINIONS = 24;
export const MAX_BODIES = 48;
export const MAX_SHOTS = 64;
export const MAX_DROPS = 48;
export const MAX_EVENTS = 16;
export const MAX_GEAR = 8;
const MAX_TEXT = 64;
const MAX_COORD = 100000;

// Effects on a whelp or a creature, as bits.
export const FX_POISON = 1;
export const FX_FREEZE = 2;
export const FX_LIGHTNING = 4;
export const FX_HASTE = 8;
const FX_ALL = FX_POISON | FX_FREEZE | FX_LIGHTNING | FX_HASTE;

export const SHOT_WHELP = 0;
export const SHOT_ENEMY = 1;
export const SHOT_FIREBALL = 2;

// A one-shot happening. The first number says which: a swing arc from a point to a point of a given reach and half angle (0 for the usual), a flash on a whelp (by seat) or a creature (by index),
// a ring from a skill's burst.
export const EVENT_SWING = 1;
export const EVENT_FLASH_WHELP = 2;
export const EVENT_FLASH_CREATURE = 3;
export const EVENT_BURST = 4;
// How many numbers each kind holds after its kind.
// What each kind holds after its kind, as tuple kinds, so a joiner never accepts a seat, an index or a radius that its drawing could not use.
const EVENT_KINDS: Record<number, string> = { [EVENT_SWING]: "pppprd", [EVENT_FLASH_WHELP]: "tc", [EVENT_FLASH_CREATURE]: "m", [EVENT_BURST]: "pprk" };

// A whelp as a joiner reads it, with its aim as a unit direction. On the wire it is a row (see WHELP_ROW).
export interface SnapWhelp {
  seat: number;
  x: number;
  y: number;
  aimX: number;
  aimY: number;
  face: string;
  frame: number;
  down: boolean;
  clan: string;
  color: number;
  sex: string;
  worn: (string | null)[];
  hp: number;
  maxHp: number;
  xp: number;
  level: number;
  unspent: number;
  gold: number;
  fx: number;
  // The skill's cooldown in seconds, and its charge from 0 to 1.
  cooldown: number;
  charge: number;
  ready: boolean;
}

export interface SnapTrial {
  id: string;
  sec: number;
  defeated: number;
  boss: boolean | null;
}

// What goes over the wire. Every list is a list of rows, which are arrays and not objects, so no field name is sent: a name costs bytes at every row, 20 times a
// second. Positions are whole pixels (the entities draw rounded positions), and a direction is whole degrees.
export interface Snapshot {
  tick: number;
  phase: string;
  map: string;
  trial: SnapTrial | null;
  // WHELP_ROW: seat, x, y, aim degrees, facing, walk frame, down, clan, colour, sex (0 male, 1 female), hp, max hp, xp, level, unspent points, gold,
  // effects bits, skill cooldown (seconds, one decimal), charge (percent), ready, then the worn gear by slot.
  whelps: (string | number | (string | null)[])[][];
  // spawn index, type id, x, y, hp, effects bits, engaged (0 or 1)
  creatures: (string | number)[][];
  // type id, x, y, hp, max hp, seconds left
  minions: (string | number)[][];
  // type id, x, y, seconds left
  bodies: (string | number)[][];
  // kind (0 whelp, 1 enemy, 2 fireball), x, y, direction in degrees
  shots: number[][];
  // col, row, item id, count, owner seat
  drops: (string | number)[][];
  // Each happened since the last snapshot and rides in this one only. EVENT_SWING: from x, y, to x, y, reach, half angle in degrees (0 for the usual).
  // EVENT_FLASH_WHELP: seat, colour. EVENT_FLASH_CREATURE: spawn index. EVENT_BURST: x, y, radius, colour (-1 for the usual).
  events: number[][];
  notice: string | null;
}

// What the host's scene hands the builder: plain values, already read from its game. A creature that is defeated is in the list and left out of the snapshot.
export interface WorldView {
  map: string;
  phase: string;
  trial: SnapTrial | null;
  whelps: SnapWhelp[];
  creatures: { i: number; type: string; x: number; y: number; hp: number; fx: number; engaged: boolean; defeated: boolean }[];
  minions: { type: string; x: number; y: number; hp: number; maxHp: number; leftSec: number }[];
  bodies: { type: string; x: number; y: number; leftSec: number }[];
  shots: { kind: number; x: number; y: number; dx: number; dy: number }[];
  drops: { col: number; row: number; item: string; count: number; owner: number }[];
  notice: string | null;
}

// The effects on a whelp or a creature as bits, for the snapshot.
export function effectBits(effects: { poison?: unknown; freeze?: unknown; lightning?: unknown; haste?: unknown } | undefined): number {
  return (effects?.poison ? FX_POISON : 0) | (effects?.freeze ? FX_FREEZE : 0) | (effects?.lightning ? FX_LIGHTNING : 0) | (effects?.haste ? FX_HASTE : 0);
}

const r0 = (n: number): number => Math.round(n);
// A whole number that is not below zero, for hit points, XP and gold, which the checker holds to 0 or more.
const pos = (n: number): number => Math.max(0, Math.round(n));
const r1 = (n: number): number => Math.round(n * 10) / 10;
const cut = (s: string): string => s.slice(0, MAX_TEXT);

// A direction as whole degrees from 0 to 359, and back to a unit vector.
export function angleDeg(dx: number, dy: number): number {
  return (Math.round((Math.atan2(dy, dx) * 180) / Math.PI) + 360) % 360;
}
export function dirOf(deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

// A whelp row read back as a whelp.
export function readWhelp(row: readonly (string | number | (string | null)[])[]): SnapWhelp {
  const dir = dirOf(row[3] as number);
  return {
    seat: row[0] as number, x: row[1] as number, y: row[2] as number, aimX: dir.x, aimY: dir.y, face: row[4] as string, frame: row[5] as number, down: row[6] === 1, clan: row[7] as string,
    color: row[8] as number, sex: row[9] === 1 ? "female" : "male", hp: row[10] as number, maxHp: row[11] as number, xp: row[12] as number, level: row[13] as number, unspent: row[14] as number,
    gold: row[15] as number, fx: row[16] as number, cooldown: row[17] as number, charge: (row[18] as number) / 100, ready: row[19] === 1, worn: row[20] as (string | null)[],
  };
}

// Builds the snapshot of a world at a tick, with the events since the last one. Rounds every number and leaves out what is defeated or gone.
export function buildSnapshot(world: WorldView, tick: number, events: readonly number[][]): Snapshot {
  return {
    tick,
    phase: world.phase,
    map: world.map,
    trial: world.trial ? { id: world.trial.id, sec: r1(world.trial.sec), defeated: world.trial.defeated, boss: world.trial.boss } : null,
    whelps: world.whelps.slice(0, MAX_WHELPS).map((w) => [
      w.seat, r0(w.x), r0(w.y), angleDeg(w.aimX, w.aimY), w.face, w.frame, w.down ? 1 : 0, w.clan, w.color, w.sex === "female" ? 1 : 0, pos(w.hp), pos(w.maxHp), pos(w.xp), w.level, w.unspent, pos(w.gold), w.fx,
      r1(w.cooldown), r0(w.charge * 100), w.ready ? 1 : 0, [...w.worn],
    ]),
    creatures: world.creatures.filter((c) => !c.defeated).slice(0, MAX_CREATURES).map((c) => [c.i, c.type, r0(c.x), r0(c.y), pos(c.hp), c.fx, c.engaged ? 1 : 0]),
    minions: world.minions.slice(0, MAX_MINIONS).map((m) => [m.type, r0(m.x), r0(m.y), pos(m.hp), pos(m.maxHp), r1(m.leftSec)]),
    bodies: world.bodies.slice(0, MAX_BODIES).map((b) => [b.type, r0(b.x), r0(b.y), r1(b.leftSec)]),
    shots: world.shots.slice(0, MAX_SHOTS).map((s) => [s.kind, r0(s.x), r0(s.y), angleDeg(s.dx, s.dy)]),
    drops: world.drops.slice(0, MAX_DROPS).map((d) => [d.col, d.row, d.item, d.count, d.owner]),
    events: events.slice(-MAX_EVENTS).map((e) => [...e]),
    notice: world.notice === null ? null : cut(world.notice),
  };
}

// The events since the last send. Each rides in the next snapshot only, so a joiner plays it once. At most MAX_EVENTS are kept, the newest.
export class EventLog {
  private events: number[][] = [];

  add(kind: number, ...values: number[]): void {
    this.events.push([kind, ...values.map(r0)]);
    if (this.events.length > MAX_EVENTS) {
      this.events.shift();
    }
  }

  // What has happened since the last take, without forgetting it.
  peek(): number[][] {
    return this.events.map((e) => [...e]);
  }

  // What has happened since the last take, which the log then forgets.
  take(): number[][] {
    const out = this.events;
    this.events = [];
    return out;
  }
}

// ---- the joiner's check ----

function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function num(v: unknown, lo = -MAX_COORD, hi = MAX_COORD): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
}
function int(v: unknown, lo = 0, hi = MAX_COORD): number | null {
  const n = num(v, lo, hi);
  return n !== null && Number.isInteger(n) ? n : null;
}
function str(v: unknown): string | null {
  return typeof v === "string" && v.length <= MAX_TEXT ? v : null;
}

// A list of tuples, each checked by `row`, or null when it is not a list, is over its cap, or has a row that is not valid.
function list<T>(v: unknown, cap: number, row: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > cap) {
    return null;
  }
  const out: T[] = [];
  for (const item of v) {
    const r = row(item);
    if (r === null) {
      return null;
    }
    out.push(r);
  }
  return out;
}

// A tuple of the given kinds: "i" a whole number, "g" a whole number up to 2^31 (hit points, XP and gold), "r" a distance up to 5000, "m" a spawn index, "k" a colour or -1, "p" a whole number that may be negative, "n" a number, "s" a short string, "b" a 0 or 1, "t" a seat from 0 to 3,
// "d" whole degrees from 0 to 359, "c" a colour, "f" effect bits and "q" a percent.
function tuple(item: unknown, kinds: string): (string | number)[] | null {
  if (!Array.isArray(item) || item.length !== kinds.length) {
    return null;
  }
  const out: (string | number)[] = [];
  for (let k = 0; k < kinds.length; k++) {
    const v = tupleValue(kinds[k], item[k]);
    if (v === null) {
      return null;
    }
    out.push(v);
  }
  return out;
}

function tupleValue(kind: string, v: unknown): string | number | null {
  switch (kind) {
    case "s": return str(v);
    case "i": return int(v);
    case "g": return int(v, 0, 2 ** 31);
    case "r": return int(v, 0, 5000);
    case "m": return int(v, 0, 1023);
    case "k": return int(v, -1, 0xffffff);
    case "p": return int(v, -MAX_COORD, MAX_COORD);
    case "b": return int(v, 0, 1);
    case "t": return int(v, 0, MAX_WHELPS - 1);
    case "d": return int(v, 0, 359);
    case "c": return int(v, 0, 0xffffff);
    case "f": return int(v, 0, FX_ALL);
    case "q": return int(v, 0, 100);
    default: return num(v);
  }
}

const WHELP_KINDS = "tppdsibscbgggiigfnqb";

// A whelp row, or null when it is not one: twenty values of the kinds above, then the worn gear (at most MAX_GEAR, each an id or null).
function whelpRow(item: unknown): (string | number | (string | null)[])[] | null {
  if (!Array.isArray(item) || item.length !== WHELP_KINDS.length + 1) {
    return null;
  }
  const head = tuple(item.slice(0, WHELP_KINDS.length), WHELP_KINDS);
  const worn = item[WHELP_KINDS.length];
  if (head === null || !Array.isArray(worn) || worn.length > MAX_GEAR || !worn.every((g) => g === null || str(g) !== null)) {
    return null;
  }
  return [...head, [...worn] as (string | null)[]];
}

// A snapshot as a joiner receives it, or null when it is not one. The result holds only known fields, within the caps.
export function parseSnapshot(value: unknown): Snapshot | null {
  if (!isObject(value)) {
    return null;
  }
  const tick = int(value.tick, 0, 2 ** 31);
  const phase = str(value.phase);
  const map = str(value.map);
  const whelps = list(value.whelps, MAX_WHELPS, whelpRow);
  const creatures = list(value.creatures, MAX_CREATURES, (c) => tuple(c, "isppgfb"));
  const minions = list(value.minions, MAX_MINIONS, (m) => tuple(m, "sppggn"));
  const bodies = list(value.bodies, MAX_BODIES, (b) => tuple(b, "sppn"));
  const shots = list(value.shots, MAX_SHOTS, (s) => {
    const t = tuple(s, "ippd");
    return t !== null && (t[0] as number) <= SHOT_FIREBALL ? (t as number[]) : null;
  });
  const drops = list(value.drops, MAX_DROPS, (d) => tuple(d, "iisip"));
  const events = list(value.events, MAX_EVENTS, (e) => {
    const kinds = Array.isArray(e) && typeof e[0] === "number" ? EVENT_KINDS[e[0]] : undefined;
    const values = kinds !== undefined ? tuple((e as unknown[]).slice(1), kinds) : null;
    return values === null ? null : [(e as number[])[0], ...(values as number[])];
  });
  let trial: SnapTrial | null = null;
  if (value.trial !== null) {
    const t = value.trial;
    const id = isObject(t) ? str(t.id) : null;
    const sec = isObject(t) ? num(t.sec, 0, 1e6) : null;
    const defeated = isObject(t) ? int(t.defeated) : null;
    if (!isObject(t) || id === null || sec === null || defeated === null || (t.boss !== null && typeof t.boss !== "boolean")) {
      return null;
    }
    trial = { id, sec, defeated, boss: t.boss as boolean | null };
  }
  const notice = value.notice === null ? null : str(value.notice);
  if (tick === null || phase === null || map === null || whelps === null || creatures === null || minions === null || bodies === null || shots === null || drops === null || events === null || (value.notice !== null && notice === null)) {
    return null;
  }
  return { tick, phase, map, trial, whelps, creatures, minions, bodies, shots, drops, events: events as number[][], notice };
}

// Keeps a snapshot within the budget before it is sent, so a crowded world can never take the host's connection down for size. The least valuable lists go
// first: the events, the bodies, the drops, the shots, the minions, then the creatures from the end. The whelps and the header never go.
export function fitSnapshot(snapshot: Snapshot, budget = SNAPSHOT_BUDGET_BYTES): Snapshot {
  const out: Snapshot = { ...snapshot };
  const over = (): boolean => new TextEncoder().encode(JSON.stringify(snapshotMessage(out))).length > budget;
  const lists = out as unknown as Record<string, unknown[]>;
  for (const key of ["events", "bodies", "drops", "shots", "minions", "creatures"]) {
    while (over() && lists[key].length > 0) {
      lists[key] = lists[key].slice(0, Math.floor(lists[key].length / 2));
    }
  }
  return out;
}

// What a joiner keeps: the latest snapshot that checks out and is newer than the last, and how many have been kept.
// The most unplayed events a joiner keeps.
const MAX_PENDING_EVENTS = 64;

export class SnapshotKeeper {
  latest: Snapshot | null = null;
  count = 0;
  lastAtMs = 0;
  // The snapshot before the latest and when it arrived, for smoothing between the two (Network play 04b).
  previous: Snapshot | null = null;
  previousAtMs = 0;
  // The events of every snapshot received and not yet played, so a joiner drawing less often than snapshots come plays them all (capped).
  private pending: number[][] = [];

  takeEvents(): number[][] {
    const out = this.pending;
    this.pending = [];
    return out;
  }

  // Reads a received payload. Returns true when it was kept.
  receive(payload: unknown, nowMs: number): boolean {
    const message = isObject(payload) && payload.kind === "snapshot" ? payload.snapshot : null;
    const snap = parseSnapshot(message);
    if (snap === null || (this.latest !== null && snap.tick <= this.latest.tick)) {
      return false;
    }
    this.pending.push(...snap.events);
    if (this.pending.length > MAX_PENDING_EVENTS) {
      this.pending.splice(0, this.pending.length - MAX_PENDING_EVENTS);
    }
    this.previous = this.latest;
    this.previousAtMs = this.lastAtMs;
    this.latest = snap;
    this.count++;
    this.lastAtMs = nowMs;
    return true;
  }

  ageMs(nowMs: number): number | null {
    return this.latest === null ? null : nowMs - this.lastAtMs;
  }

  reset(): void {
    this.latest = null;
    this.count = 0;
    this.lastAtMs = 0;
    this.previous = null;
    this.previousAtMs = 0;
    this.pending = [];
  }
}

export function snapshotMessage(snapshot: Snapshot): { kind: "snapshot"; snapshot: Snapshot } {
  return { kind: "snapshot", snapshot };
}

// The snapshot message, for the generated reference (REQ-SNAP-7). It rides as the `payload` of a host `message` to `"all"`.
export const SNAPSHOT_MESSAGE_DOCS: readonly { direction: string; kind: string; fields: string; note: string }[] = [
  {
    direction: "host to every joiner",
    kind: "`snapshot`",
    fields: "snapshot",
    note: `The world as the host sees it, sent every ${SNAPSHOT_SEND_MS} ms while the game runs, once to each joiner (a host \`message\` to \`"all"\`). \`snapshot\` holds \`tick\`, \`phase\`, \`map\` (the map's name, which a joiner builds from), \`trial\`, the \`notice\`, and lists of rows, which are arrays so that no field name is sent twice: \`whelps\` (seat, x, y, aim degrees, facing, walk frame, down, clan, colour, sex, hit points, max hit points, XP, level, unspent points, gold, effects bits, skill cooldown, charge percent, ready, then the worn gear), \`creatures\` (spawn index, type, x, y, hp, effects bits, engaged), \`minions\`, \`bodies\`, \`shots\` (kind 0 whelp, 1 enemy, 2 fireball, x, y, direction degrees) and \`drops\`. \`events\` are what happened since the last snapshot (swing, flash, burst, at most ${MAX_EVENTS}) and ride in one snapshot only. Positions are whole pixels and directions whole degrees. The joiner checks every field, count and number, keeps only what is known, and keeps a snapshot only when its tick is newer than the last. The relay's message limit is 4096 bytes and a snapshot is held to a budget of ${SNAPSHOT_BUDGET_BYTES}.`,
  },
];
