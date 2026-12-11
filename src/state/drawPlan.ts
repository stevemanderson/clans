// What a joiner draws from the snapshots it holds (Network play 04b). Pure: no Phaser import. `planFrame` turns the newest snapshot, and the one before it for
// smoothing, into plain lists the scene only has to show. Everything from the host is checked against the game's own tables here, so a name that is not
// known is left out and nothing else in the joiner sees it.
import { blendFraction, blendPoint } from "./blend";
import { readWhelp, type SnapWhelp, type Snapshot } from "./snapshot";
import { clanById, enemyById, facingOf, itemById, mapByName, plainText, trialById } from "./worldNames";
import type { MapDef } from "../config/maps";
import type { TrialDef } from "../config/trials";
import type { ItemDef } from "../config/items";
import type { EnemyType } from "../config/enemy-types";
import type { Vec2 } from "./movement";
import { ITEM_TYPES } from "../config/items";
import { GEAR_LAYER_ORDER } from "../config/equipment";
import { WHELP_COLORS } from "../config/players";

// An item may be worn only in a slot its type fills, and a whelp has only the four join colours: the joiner makes a texture for every distinct look it draws, so the host
// is not allowed to invent looks.
const SLOTS_OF = new Map<string, readonly string[]>(ITEM_TYPES.map((t) => [t.id, t.slots]));
const fits = (item: ItemDef | null, slot: string): boolean => item === null || (SLOTS_OF.get(item.type)?.includes(slot) ?? false);
const clampHp = (hp: number, max: number): number => Math.min(Math.max(hp, 0), max);
// The largest reach or radius an event may draw, in pixels; the real ones are far smaller.
export const EVENT_MAX_PX = 400;

export interface PlanWhelp extends SnapWhelp {
  worn: (string | null)[];
  wornItems: (ItemDef | null)[];
}
export interface PlanCreature { i: number; type: EnemyType; x: number; y: number; hp: number; fx: number; engaged: boolean }
export interface PlanMinion { type: EnemyType; x: number; y: number; hp: number; maxHp: number; leftSec: number }
export interface PlanBody { type: EnemyType; x: number; y: number; leftSec: number }
export interface PlanShot { kind: number; x: number; y: number; dx: number; dy: number }
export interface PlanDrop { col: number; row: number; item: ItemDef; count: number; owner: number }

export interface DrawPlan {
  tick: number;
  phase: string;
  map: MapDef;
  trial: { def: TrialDef; sec: number; defeated: number; boss: boolean | null } | null;
  whelps: PlanWhelp[];
  creatures: PlanCreature[];
  minions: PlanMinion[];
  bodies: PlanBody[];
  shots: PlanShot[];
  drops: PlanDrop[];
  // The events of the newest snapshot, for the scene to play when it has not played this tick.
  events: number[][];
  notice: string | null;
}

export interface Held {
  snapshot: Snapshot;
  atMs: number;
}

// The plan for this frame, or null when the newest snapshot names a map this game does not have.
export function planFrame(prev: Held | null, next: Held, nowMs: number): DrawPlan | null {
  const snap = next.snapshot;
  const map = mapByName(snap.map);
  if (map === null) {
    return null;
  }
  const t = prev === null ? 1 : blendFraction(prev.atMs, next.atMs, nowMs);
  // A thing with an identity (a whelp by seat, a creature by spawn index) is blended with the same thing in the older snapshot, if it was there.
  const oldWhelp = new Map<number, Vec2>();
  const oldCreature = new Map<number, Vec2>();
  if (prev !== null) {
    prev.snapshot.whelps.forEach((row) => oldWhelp.set(row[0] as number, { x: row[1] as number, y: row[2] as number }));
    prev.snapshot.creatures.forEach((row) => oldCreature.set(row[0] as number, { x: row[2] as number, y: row[3] as number }));
  }
  const seen = new Set<number>();
  const whelps: PlanWhelp[] = [];
  for (const row of snap.whelps) {
    const w = readWhelp(row);
    if (seen.has(w.seat) || clanById(w.clan) === null || !WHELP_COLORS.includes(w.color)) {
      continue;
    }
    seen.add(w.seat);
    const from = oldWhelp.get(w.seat);
    const at = from ? blendPoint(from, { x: w.x, y: w.y }, t) : { x: w.x, y: w.y };
    whelps.push({ ...w, x: at.x, y: at.y, face: facingOf(w.face), wornItems: GEAR_LAYER_ORDER.map((slot, i) => {
        const id = w.worn[i];
        const found = id === null || id === undefined ? null : itemById(id);
        return fits(found, slot) ? found : null;
      }) });
  }
  const seenCreature = new Set<number>();
  const creatures: PlanCreature[] = [];
  for (const row of snap.creatures) {
    const type = enemyById(row[1] as string);
    const i = row[0] as number;
    if (type === null || seenCreature.has(i)) {
      continue;
    }
    seenCreature.add(i);
    const to = { x: row[2] as number, y: row[3] as number };
    const from = oldCreature.get(i);
    const at = from ? blendPoint(from, to, t) : to;
    creatures.push({ i, type, x: at.x, y: at.y, hp: clampHp(row[4] as number, type.maxHp), fx: row[5] as number, engaged: row[6] === 1 });
  }
  const minions: PlanMinion[] = [];
  for (const row of snap.minions) {
    const type = enemyById(row[0] as string);
    if (type !== null) {
      minions.push({ type, x: row[1] as number, y: row[2] as number, hp: clampHp(row[3] as number, type.maxHp), maxHp: Math.min(row[4] as number, type.maxHp), leftSec: row[5] as number });
    }
  }
  const bodies: PlanBody[] = [];
  for (const row of snap.bodies) {
    const type = enemyById(row[0] as string);
    if (type !== null) {
      bodies.push({ type, x: row[1] as number, y: row[2] as number, leftSec: row[3] as number });
    }
  }
  const shots: PlanShot[] = snap.shots.map((row) => {
    const rad = ((row[3] as number) * Math.PI) / 180;
    return { kind: row[0], x: row[1], y: row[2], dx: Math.cos(rad), dy: Math.sin(rad) };
  });
  const drops: PlanDrop[] = [];
  for (const row of snap.drops) {
    const item = itemById(row[2] as string);
    if (item !== null && (row[0] as number) >= 0 && (row[1] as number) >= 0 && (row[0] as number) < map.cols && (row[1] as number) < map.rows) {
      drops.push({ col: row[0] as number, row: row[1] as number, item, count: row[3] as number, owner: row[4] as number });
    }
  }
  const def = snap.trial ? trialById(snap.trial.id) : null;
  return {
    tick: snap.tick,
    phase: snap.phase,
    map,
    trial: snap.trial && def ? { def, sec: snap.trial.sec, defeated: snap.trial.defeated, boss: snap.trial.boss } : null,
    whelps,
    creatures,
    minions,
    bodies,
    shots,
    drops,
    events: snap.events.map(drawableEvent),
    notice: snap.notice === null ? null : plainText(snap.notice) || null,
  };
}

// An event with its reach or radius held to a drawable size.
export function drawableEvent(e: number[]): number[] {
  if (e[0] === 1) {
    return e.map((v, i) => (i === 5 ? Math.min(v, EVENT_MAX_PX) : v));
  }
  return e[0] === 4 ? e.map((v, i) => (i === 3 ? Math.min(v, EVENT_MAX_PX) : v)) : e;
}
