// The saved formats (Persistence 01): a session record and a character record, a validator that refuses anything wrong with a reason
// that names the field, and an upgrader for older versions. Plain functions with no Phaser or browser import, so every rule runs
// under the Node tests. A record is untrusted data (a person can edit what is in their browser): it is upgraded, then checked
// field by field, and either comes back whole or is refused, never half-loaded. Limits and the version are in config/save.ts.
import { isFree, treeFor } from "./skillTree";
import { TRIAL_GOAL_TYPES } from "../config/trials";
import { Clan, CLANS } from "../config/clans";
import { STAGES } from "../config/stages";
import { maxHpTotal } from "./whelpStats";
import { largestMaxHpBonus, statBonuses } from "./passives";
import { DEFAULT_SEX, SEXES, Sex } from "../config/sex";
import { ENEMY_TYPES } from "../config/enemy-types";
import { EQUIPMENT_SLOTS } from "../config/equipment";
import { BAG_CELLS, CHEST_CELLS, ITEM_TYPES, ITEMS, ItemDef, ItemTypeDef, itemDef } from "../config/items";
import { MAX_WHELPS, WHELP_COLORS } from "../config/players";
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  ID_MAX,
  ID_PATTERN,
  MAX_GOLD,
  MAX_LEVEL,
  MAX_STAT,
  MAX_XP,
  NAME_MAX,
  SAVE_VERSION,
  MAX_EARNED_GOALS,
  EARNED_GOAL_MAX,
} from "../config/save";
import { SHOP_CELLS } from "../config/shop";
import { TRIALS } from "../config/trials";
import { clanSkillIds } from "./clans";
import { BagStack, Inventory } from "./inventory";
import type { PartyMember } from "./party";
import type { Shop } from "./shop";
import { WhelpStats } from "./whelpStats";

export type RecordKind = "session" | "character";

// A stack as saved: the item's id, not the item.
export interface StackRecord {
  item: string;
  count: number;
}

export interface InventoryRecord {
  bag: (StackRecord | null)[];
  // The item id in each equipment slot, by slot id. A two-handed item is in both of its slots.
  equipped: Record<string, string | null>;
}

// What a whelp holds that is its own, apart from its clan: shared by a character record and a guest seat.
export interface WhelpState {
  sex: Sex;
  skill: string | null;
  stats: WhelpStats;
  earnedGoals: string[];
  unlocked: string[];
  inventory: InventoryRecord;
  chest: (StackRecord | null)[];
  gold: number;
}

// REQ-PER-2.
export interface CharacterRecord extends WhelpState {
  id: string;
  name: string;
  version: number;
  clan: string;
}

// One seat of a session: the clan and join colour index it locked, and either a character it plays or a guest's whelp.
export interface SeatRecord {
  clan: string;
  colorIndex: number;
  characterId?: string;
  member?: WhelpState;
}

export interface ShopRecord {
  gold: number;
  stock: (StackRecord | null)[];
}

// REQ-PER-1.
export interface SessionRecord {
  id: string;
  name: string;
  savedAt: number;
  version: number;
  difficulty: string;
  completed: string[];
  seen: string[];
  shop: ShopRecord;
  seats: SeatRecord[];
}

// The result of checking a record: the record, or the field that is wrong and a reason that names it.
export type Checked<T> = { ok: true; record: T } | { ok: false; field: string; reason: string };

// The game's own tables a record is checked against. Injectable so a test can use small ones.
export interface SaveTables {
  clans: readonly Clan[];
  items: readonly ItemDef[];
  itemTypes: readonly ItemTypeDef[];
  slotIds: readonly string[];
  trialIds: readonly string[];
  enemyTypeIds: readonly string[];
  bagCells: number;
  chestCells: number;
  shopCells: number;
  colorCount: number;
  maxSeats: number;
  difficulties: readonly string[];
}

export const SAVE_TABLES: SaveTables = {
  clans: CLANS,
  items: ITEMS,
  itemTypes: ITEM_TYPES,
  slotIds: EQUIPMENT_SLOTS.map((s) => s.id),
  trialIds: TRIALS.map((t) => t.id),
  enemyTypeIds: ENEMY_TYPES.map((t) => t.id),
  bagCells: BAG_CELLS,
  chestCells: CHEST_CELLS,
  shopCells: SHOP_CELLS,
  colorCount: WHELP_COLORS.length,
  maxSeats: MAX_WHELPS,
  difficulties: DIFFICULTIES,
};

// ---- Checking ----

// Thrown inside the checks and caught once at the top, so each check reads as a plain statement.
class Refusal extends Error {
  constructor(
    readonly field: string,
    why: string,
  ) {
    super(`${field}: ${why}`);
  }
}

function describe(v: unknown): string {
  if (typeof v === "string") {
    return JSON.stringify(v.length > 40 ? `${v.slice(0, 40)}...` : v);
  }
  return v === undefined ? "missing" : Array.isArray(v) ? "a list" : v === null ? "null" : typeof v === "object" ? "an object" : String(v);
}

// An object with exactly these keys: a missing key and an unknown key are both refused.
function exactObject(v: unknown, path: string, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new Refusal(path || "record", `must be an object, not ${describe(v)}`);
  }
  const o = v as Record<string, unknown>;
  for (const key of Object.keys(o)) {
    if (!keys.includes(key) && !optional.includes(key)) {
      throw new Refusal(path ? `${path}.${key}` : key, "is not a saved field");
    }
  }
  for (const key of keys) {
    if (!(key in o) || o[key] === undefined) {
      throw new Refusal(path ? `${path}.${key}` : key, "is missing");
    }
  }
  return o;
}

function int(v: unknown, path: string, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new Refusal(path, `must be a whole number, not ${describe(v)}`);
  }
  if (v < min || v > max) {
    throw new Refusal(path, `must be from ${min} to ${max}, not ${v}`);
  }
  return v;
}

function text(v: unknown, path: string): string {
  if (typeof v !== "string") {
    throw new Refusal(path, `must be text, not ${describe(v)}`);
  }
  return v;
}

function idText(v: unknown, path: string): string {
  const s = text(v, path);
  if (s.length < 1 || s.length > ID_MAX || !ID_PATTERN.test(s)) {
    throw new Refusal(path, `must be 1 to ${ID_MAX} letters, digits, - or _, not ${describe(s)}`);
  }
  return s;
}

// Plain text only: no control characters (a newline included) and no angle brackets.
function nameText(v: unknown, path: string): string {
  const s = text(v, path);
  if (s.trim().length === 0) {
    throw new Refusal(path, "must not be empty");
  }
  if ([...s].length > NAME_MAX) {
    throw new Refusal(path, `is too long (${[...s].length} characters, at most ${NAME_MAX})`);
  }
  if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/u.test(s)) {
    throw new Refusal(path, "must be plain text, with no control characters or angle brackets");
  }
  return s;
}

// For a name typed by a player (a rename): the same rules a record's name is held to, as a result instead of a throw.
export function checkName(v: unknown): Checked<string> {
  try {
    return { ok: true, record: nameText(v, "name") };
  } catch (e) {
    return refused(e);
  }
}

function list(v: unknown, path: string, length?: number): unknown[] {
  if (!Array.isArray(v)) {
    throw new Refusal(path, `must be a list, not ${describe(v)}`);
  }
  if (length !== undefined && v.length !== length) {
    throw new Refusal(path, `must have ${length} entries, not ${v.length}`);
  }
  return v;
}

function oneOf(v: unknown, path: string, allowed: readonly string[], what: string): string {
  const s = text(v, path);
  if (!allowed.includes(s)) {
    throw new Refusal(path, `${JSON.stringify(s)} is not ${what}`);
  }
  return s;
}

function stack(v: unknown, path: string, t: SaveTables): StackRecord | null {
  if (v === null) {
    return null;
  }
  const o = exactObject(v, path, ["item", "count"]);
  const id = oneOf(o.item, `${path}.item`, t.items.map((i) => i.id), "an item the game has");
  const type = t.itemTypes.find((x) => x.id === t.items.find((i) => i.id === id)!.type);
  if (!type) {
    throw new Refusal(`${path}.item`, `has an item type the game does not have`);
  }
  return { item: id, count: int(o.count, `${path}.count`, 1, type.stackMax) };
}

function grid(v: unknown, path: string, cells: number, t: SaveTables): (StackRecord | null)[] {
  return list(v, path, cells).map((s, i) => stack(s, `${path}[${i}]`, t));
}

function inventory(v: unknown, path: string, t: SaveTables): InventoryRecord {
  const o = exactObject(v, path, ["bag", "equipped"]);
  const bag = grid(o.bag, `${path}.bag`, t.bagCells, t);
  const eq = exactObject(o.equipped, `${path}.equipped`, t.slotIds);
  const equipped: Record<string, string | null> = {};
  for (const slot of t.slotIds) {
    const at = `${path}.equipped.${slot}`;
    if (eq[slot] === null) {
      equipped[slot] = null;
      continue;
    }
    const id = oneOf(eq[slot], at, t.items.map((i) => i.id), "an item the game has");
    const def = t.items.find((i) => i.id === id)!;
    const type = t.itemTypes.find((x) => x.id === def.type);
    if (!type || !type.slots.includes(slot)) {
      throw new Refusal(at, `holds ${JSON.stringify(id)}, which does not fit the ${slot} slot`);
    }
    equipped[slot] = id;
  }
  // A two-handed item fills every slot its type names, and the game reads it from each.
  for (const slot of t.slotIds) {
    const id = equipped[slot];
    const type = id ? t.itemTypes.find((x) => x.id === t.items.find((i) => i.id === id)!.type) : undefined;
    for (const other of type?.slots ?? []) {
      if (equipped[other] !== id) {
        throw new Refusal(`${path}.equipped.${other}`, `must hold ${JSON.stringify(id)} too, as it fills both slots`);
      }
    }
  }
  // An empty weapon slot is fine (the whelp attacks bare-handed), but whatever is in it must be a weapon.
  const weapon = equipped.weapon ? t.items.find((i) => i.id === equipped.weapon) : undefined;
  if (equipped.weapon && !weapon?.weaponId) {
    throw new Refusal(`${path}.equipped.weapon`, "must hold a weapon");
  }
  return { bag, equipped };
}

function stats(v: unknown, path: string): WhelpStats {
  const o = exactObject(v, path, ["maxHp", "hp", "attack", "defence", "speed", "level", "xp", "unspentPoints"]);
  const maxHp = int(o.maxHp, `${path}.maxHp`, 1, MAX_STAT);
  const level = int(o.level, `${path}.level`, 1, MAX_LEVEL);
  // The growth stage's Max HP bonus is not stored, so a whelp at full health in a later stage holds more than maxHp (Growth stages, REQ-5).
  // The bound is the largest bonus any stage gives, not the level's own, so tuning the stage table never makes a saved character unloadable;
  // fromWhelpState trims hp to the Max HP total the stage really gives.
  const maxHpWithStage = maxHp + Math.max(...STAGES.map((s) => s.bonus.maxHp)) + largestMaxHpBonus();
  // Heal rounds up and nothing else makes a fraction, but hp only has to be a number between 0 and the maximum.
  if (typeof o.hp !== "number" || !Number.isFinite(o.hp) || o.hp < 0 || o.hp > maxHpWithStage) {
    throw new Refusal(`${path}.hp`, `must be from 0 to maxHp plus the largest stage and passive Max HP bonuses (${maxHpWithStage}), not ${describe(o.hp)}`);
  }
  return {
    maxHp,
    hp: o.hp,
    attack: int(o.attack, `${path}.attack`, 0, MAX_STAT),
    defence: int(o.defence, `${path}.defence`, 0, MAX_STAT),
    speed: int(o.speed, `${path}.speed`, 0, MAX_STAT),
    level,
    xp: int(o.xp, `${path}.xp`, 0, MAX_XP),
    unspentPoints: int(o.unspentPoints, `${path}.unspentPoints`, 0, MAX_STAT),
  };
}

// The Trial is not checked against the table: removing a map must not make a saved whelp unloadable, and its goals just pay nothing.
function earnedGoals(v: unknown, path: string): string[] {
  const seen = new Set<string>();
  const entries = list(v, path);
  if (entries.length > MAX_EARNED_GOALS) {
    throw new Refusal(path, `must hold at most ${MAX_EARNED_GOALS} goals, not ${entries.length}`);
  }
  return entries.map((x, i) => {
    const at = `${path}[${i}]`;
    const colon = typeof x === "string" ? x.lastIndexOf(":") : -1;
    if (typeof x !== "string" || x.length > EARNED_GOAL_MAX || colon < 1 || !(TRIAL_GOAL_TYPES as readonly string[]).includes(x.slice(colon + 1))) {
      throw new Refusal(at, `must be a Trial id, a colon and a goal type, not ${describe(x)}`);
    }
    if (seen.has(x)) {
      throw new Refusal(at, `lists ${JSON.stringify(x)} twice`);
    }
    seen.add(x);
    return x;
  });
}

function clanId(v: unknown, path: string, t: SaveTables): Clan {
  const id = oneOf(v, path, t.clans.map((c) => c.id), "a clan the game has");
  return t.clans.find((c) => c.id === id)!;
}

const WHELP_KEYS = ["sex", "skill", "stats", "earnedGoals", "unlocked", "inventory", "chest", "gold"] as const;

function whelpState(o: Record<string, unknown>, path: string, clan: Clan, t: SaveTables): WhelpState {
  const at = (k: string): string => (path ? `${path}.${k}` : k);
  let skill: string | null = null;
  if (o.skill !== null) {
    skill = oneOf(o.skill, at("skill"), clanSkillIds(clan), `a skill of the ${clan.id} clan`);
  }
  const unlocked = idSet(o.unlocked, at("unlocked"), treeFor(clan).map((n) => n.id), `a node of the ${clan.id} skill tree`);
  // A tree repriced since the save must not leave a whelp carrying a skill it has not unlocked: it keeps the skill.
  const carried = treeFor(clan).find((n) => n.kind === "skill" && n.skill === skill);
  if (carried && !isFree(carried) && !unlocked.includes(carried.id)) {
    unlocked.push(carried.id);
  }
  return {
    sex: oneOf(o.sex, at("sex"), SEXES, "male or female") as Sex,
    skill,
    stats: stats(o.stats, at("stats")),
    earnedGoals: earnedGoals(o.earnedGoals, at("earnedGoals")),
    unlocked,
    inventory: inventory(o.inventory, at("inventory"), t),
    chest: grid(o.chest, at("chest"), t.chestCells, t),
    gold: int(o.gold, at("gold"), 0, MAX_GOLD),
  };
}

function version(o: Record<string, unknown>): number {
  return int(o.version, "version", 1, SAVE_VERSION);
}

// REQ-PER-3: every field of a character record, against the game's tables.
export function validateCharacter(raw: unknown, t: SaveTables = SAVE_TABLES): Checked<CharacterRecord> {
  try {
    const o = exactObject(raw, "", ["id", "name", "version", "clan", ...WHELP_KEYS]);
    const clan = clanId(o.clan, "clan", t);
    return {
      ok: true,
      record: { id: idText(o.id, "id"), name: nameText(o.name, "name"), version: version(o), clan: clan.id, ...whelpState(o, "", clan, t) },
    };
  } catch (e) {
    return refused(e);
  }
}

function seat(v: unknown, path: string, t: SaveTables): SeatRecord {
  const o = exactObject(v, path, ["clan", "colorIndex"], ["characterId", "member"]);
  const clan = clanId(o.clan, `${path}.clan`, t);
  const colorIndex = int(o.colorIndex, `${path}.colorIndex`, 0, t.colorCount - 1);
  if ((o.characterId === undefined) === (o.member === undefined)) {
    throw new Refusal(path, "must hold either a characterId or a member, and not both");
  }
  if (o.characterId !== undefined) {
    return { clan: clan.id, colorIndex, characterId: idText(o.characterId, `${path}.characterId`) };
  }
  const m = exactObject(o.member, `${path}.member`, WHELP_KEYS);
  return { clan: clan.id, colorIndex, member: whelpState(m, `${path}.member`, clan, t) };
}

function idSet(v: unknown, path: string, allowed: readonly string[], what: string): string[] {
  const seen = new Set<string>();
  return list(v, path).map((x, i) => {
    const id = oneOf(x, `${path}[${i}]`, allowed, what);
    if (seen.has(id)) {
      throw new Refusal(`${path}[${i}]`, `lists ${JSON.stringify(id)} twice`);
    }
    seen.add(id);
    return id;
  });
}

// REQ-PER-3: every field of a session record, against the game's tables.
export function validateSession(raw: unknown, t: SaveTables = SAVE_TABLES): Checked<SessionRecord> {
  try {
    const o = exactObject(raw, "", ["id", "name", "savedAt", "version", "difficulty", "completed", "seen", "shop", "seats"]);
    const shop = exactObject(o.shop, "shop", ["gold", "stock"]);
    const seats = list(o.seats, "seats");
    if (seats.length < 1 || seats.length > t.maxSeats) {
      throw new Refusal("seats", `must have 1 to ${t.maxSeats} seats, not ${seats.length}`);
    }
    const checked = seats.map((s, i) => seat(s, `seats[${i}]`, t));
    const used = new Set<number>();
    const characters = new Set<string>();
    checked.forEach((s, i) => {
      if (s.characterId !== undefined) {
        if (characters.has(s.characterId)) {
          throw new Refusal(`seats[${i}].characterId`, `names character ${JSON.stringify(s.characterId)}, which another seat has`);
        }
        characters.add(s.characterId);
      }
      if (used.has(s.colorIndex)) {
        throw new Refusal(`seats[${i}].colorIndex`, `repeats colour ${s.colorIndex}, which another seat has`);
      }
      used.add(s.colorIndex);
    });
    return {
      ok: true,
      record: {
        id: idText(o.id, "id"),
        name: nameText(o.name, "name"),
        savedAt: int(o.savedAt, "savedAt", 0, Number.MAX_SAFE_INTEGER),
        version: version(o),
        difficulty: oneOf(o.difficulty, "difficulty", t.difficulties, "a difficulty the game has"),
        completed: idSet(o.completed, "completed", t.trialIds, "a Trial the game has"),
        seen: idSet(o.seen, "seen", t.enemyTypeIds, "an enemy type the game has"),
        shop: { gold: int(shop.gold, "shop.gold", 0, MAX_GOLD), stock: grid(shop.stock, "shop.stock", t.shopCells, t) },
        seats: checked,
      },
    };
  } catch (e) {
    return refused(e);
  }
}

function refused(e: unknown): { ok: false; field: string; reason: string } {
  if (e instanceof Refusal) {
    return { ok: false, field: e.field, reason: e.message };
  }
  throw e;
}

// ---- Upgrading ----

// One step turns a record of version N into one of version N + 1. It is given its own copy and returns the changed record; the
// upgrader sets the version. A step runs before the record is checked, so it must not trust the shape.
export type UpgradeStep = (record: Record<string, unknown>) => Record<string, unknown>;

// The steps by the version they upgrade from. A game update that changes a field adds a step
// here and raises SAVE_VERSION, and one that removes an item or Trial adds a step that uses retireItems or retireIds.
// retireIds only rewrites a top-level field: removing a skill tree node must also walk a session's seats[].member.unlocked.
export const UPGRADE_STEPS: Record<RecordKind, Record<number, UpgradeStep>> = {
  // Version 2 added the sex (Growth stages, REQ-9): every older whelp is male. A guest seat's whelp is `member`.
  session: {
    1: (r) => ({
      ...r,
      seats: Array.isArray(r.seats) ? r.seats.map((seat) => withDefaultSex(seat, "member")) : r.seats,
    }),
    // Version 3 added the earned Trial goals (Skill tree 01): the record does not say who did what, so every older whelp has none.
    2: (r) => ({
      ...r,
      seats: Array.isArray(r.seats) ? r.seats.map((seat) => withNoGoals(seat, "member")) : r.seats,
    }),
    // Version 4 added the bought tree nodes (Skill tree 02). A guest's clan is on its seat.
    3: (r) => ({
      ...r,
      seats: Array.isArray(r.seats) ? r.seats.map((seat) => (isObject(seat) && isObject(seat.member) ? { ...seat, member: withUnlocked(seat.member, seat.clan) } : seat)) : r.seats,
    }),
  },
  character: { 1: (r) => withDefaultSex(r) as Record<string, unknown>, 2: (r) => withNoGoals(r) as Record<string, unknown>, 3: (r) => withUnlocked(r, r.clan) },
};

// A copy of `holder` (or of its `key` field, when given) with the default fields added where it holds none. Anything that is not an object is left for
// the checker to refuse.
function withDefaultSex(holder: unknown, key?: string): unknown {
  return withDefaults(holder, { sex: DEFAULT_SEX }, key);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// A whelp from before the skill tree keeps the skill it carries: that skill's node is unlocked, if it is not free.
function withUnlocked(whelp: Record<string, unknown>, clanId: unknown): Record<string, unknown> {
  const clan = CLANS.find((c) => c.id === clanId);
  const node = clan && treeFor(clan).find((n) => n.kind === "skill" && n.skill === whelp.skill);
  return { unlocked: node && !isFree(node) ? [node.id] : [], ...whelp };
}

function withNoGoals(holder: unknown, key?: string): unknown {
  return withDefaults(holder, { earnedGoals: [] }, key);
}

function withDefaults(holder: unknown, defaults: object, key?: string): unknown {
  const add = (o: unknown): unknown => (o && typeof o === "object" && !Array.isArray(o) ? { ...defaults, ...(o as object) } : o);
  if (key === undefined) {
    return add(holder);
  }
  return holder && typeof holder === "object" && key in holder ? { ...(holder as object), [key]: add((holder as Record<string, unknown>)[key]) } : holder;
}

// REQ-PER-4: a record of an older version, upgraded one step at a time to `current`. A newer version, or a version with no step, is refused.
export function upgradeRecord(
  raw: unknown,
  kind: RecordKind,
  steps: Record<RecordKind, Record<number, UpgradeStep>> = UPGRADE_STEPS,
  current: number = SAVE_VERSION,
): Checked<Record<string, unknown>> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, field: "record", reason: `record: must be an object, not ${describe(raw)}` };
  }
  let record: Record<string, unknown>;
  try {
    // A copy made through JSON, so a step cannot change what the store holds and nothing but plain data gets through.
    record = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  } catch {
    return { ok: false, field: "record", reason: "record: is not plain data" };
  }
  const v = record.version;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
    return { ok: false, field: "version", reason: `version: must be a whole number of 1 or more, not ${describe(v)}` };
  }
  if (v > current) {
    return { ok: false, field: "version", reason: `version: ${v} is newer than this game knows (${current}). Update the game to load it` };
  }
  for (let at = v; at < current; at++) {
    const step = steps[kind][at];
    if (!step) {
      return { ok: false, field: "version", reason: `version: no way to upgrade version ${at}` };
    }
    try {
      record = { ...step(record), version: at + 1 };
    } catch {
      return { ok: false, field: "version", reason: `version: upgrading from version ${at} failed` };
    }
  }
  return { ok: true, record };
}

// For a step: maps item ids a game update removed. `map` gives the replacement, or null to remove the item (its stack becomes an empty
// cell, and an equipped slot becomes empty). Reaches the bag, chest, equipped slots, the shop and a guest seat's whelp.
export function retireItems(record: Record<string, unknown>, map: Readonly<Record<string, string | null>>): Record<string, unknown> {
  const fixStack = (s: unknown): unknown => {
    if (typeof s !== "object" || s === null || Array.isArray(s)) {
      return s;
    }
    const id = (s as { item?: unknown }).item;
    if (typeof id === "string" && Object.prototype.hasOwnProperty.call(map, id)) {
      return map[id] === null ? null : { ...(s as object), item: map[id] };
    }
    return s;
  };
  const fixGrid = (g: unknown): unknown => (Array.isArray(g) ? g.map(fixStack) : g);
  const fixWhelp = (w: unknown): unknown => {
    if (typeof w !== "object" || w === null || Array.isArray(w)) {
      return w;
    }
    const o = { ...(w as Record<string, unknown>) };
    if ("chest" in o) {
      o.chest = fixGrid(o.chest);
    }
    const inv = o.inventory;
    if (typeof inv === "object" && inv !== null && !Array.isArray(inv)) {
      const i = { ...(inv as Record<string, unknown>) };
      if ("bag" in i) {
        i.bag = fixGrid(i.bag);
      }
      const eq = i.equipped;
      if (typeof eq === "object" && eq !== null && !Array.isArray(eq)) {
        i.equipped = Object.fromEntries(Object.entries(eq).map(([slot, id]) => [slot, typeof id === "string" && Object.prototype.hasOwnProperty.call(map, id) ? map[id] : id]));
      }
      o.inventory = i;
    }
    return o;
  };
  const out = fixWhelp(record) as Record<string, unknown>;
  if (typeof out.shop === "object" && out.shop !== null && !Array.isArray(out.shop)) {
    out.shop = { ...(out.shop as object), stock: fixGrid((out.shop as { stock?: unknown }).stock) };
  }
  if (Array.isArray(out.seats)) {
    out.seats = out.seats.map((s) => (typeof s === "object" && s !== null && "member" in s ? { ...s, member: fixWhelp((s as { member: unknown }).member) } : s));
  }
  return out;
}

// For a step: maps the ids in a list field (`completed` for Trials, `seen` for enemy types) that a game update removed. A replacement
// replaces, null removes, and an id left twice by a replacement is kept once.
export function retireIds(record: Record<string, unknown>, field: string, map: Readonly<Record<string, string | null>>): Record<string, unknown> {
  const v = record[field];
  if (!Array.isArray(v)) {
    return record;
  }
  const mapped = v.flatMap((id) => (typeof id === "string" && Object.prototype.hasOwnProperty.call(map, id) ? (map[id] === null ? [] : [map[id]]) : [id]));
  return { ...record, [field]: mapped.filter((id, i) => mapped.indexOf(id) === i) };
}

// ---- Loading ----

// REQ-PER-3 and 4: what loading does to something read from a store. Upgraded to the current version, then checked.
export function loadSession(raw: unknown, t: SaveTables = SAVE_TABLES): Checked<SessionRecord> {
  const up = upgradeRecord(raw, "session");
  return up.ok ? validateSession(up.record, t) : up;
}

export function loadCharacter(raw: unknown, t: SaveTables = SAVE_TABLES): Checked<CharacterRecord> {
  const up = upgradeRecord(raw, "character");
  return up.ok ? validateCharacter(up.record, t) : up;
}

// ---- Making records from the game's state, and back ----

function stackRecord(s: BagStack | null): StackRecord | null {
  return s ? { item: s.item.id, count: s.count } : null;
}

function bagStack(s: StackRecord | null): BagStack | null {
  return s ? { item: itemDef(s.item), count: s.count } : null;
}

// A member's own state as saved: plain data with the items by id, sharing nothing with the member.
export function toWhelpState(member: Pick<PartyMember, "sex" | "skill" | "stats" | "earnedGoals" | "unlocked" | "inventory" | "chest" | "gold">): WhelpState {
  return {
    sex: member.sex,
    skill: member.skill,
    // The passive bonuses are worked out from the tree on load, never saved (Skill tree 04).
    stats: { maxHp: member.stats.maxHp, hp: member.stats.hp, attack: member.stats.attack, defence: member.stats.defence, speed: member.stats.speed, level: member.stats.level, xp: member.stats.xp, unspentPoints: member.stats.unspentPoints },
    earnedGoals: [...member.earnedGoals],
    unlocked: [...member.unlocked],
    inventory: {
      bag: member.inventory.bag.map(stackRecord),
      equipped: Object.fromEntries(Object.entries(member.inventory.equipped).map(([slot, item]) => [slot, item ? item.id : null])),
    },
    chest: member.chest.map(stackRecord),
    gold: member.gold,
  };
}

// A checked whelp state back as the party record's own fields. Only for a state that passed validation, as it looks items up by id.
export function fromWhelpState(state: WhelpState, clan: string): Pick<PartyMember, "sex" | "skill" | "stats" | "earnedGoals" | "unlocked" | "inventory" | "chest" | "gold"> {
  const inventory: Inventory = {
    bag: state.inventory.bag.map(bagStack),
    equipped: Object.fromEntries(Object.entries(state.inventory.equipped).map(([slot, id]) => [slot, id ? itemDef(id) : null])),
  };
  const stats: WhelpStats = { ...state.stats };
  // The passives' bonuses come from the tree, so the trim below counts them (Skill tree 04).
  stats.bonus = statBonuses({ clan, unlocked: state.unlocked });
  // A stage table tuned down since the save must not leave hp above the Max HP total.
  stats.hp = Math.min(stats.hp, maxHpTotal(stats));
  return { sex: state.sex, skill: state.skill, stats, earnedGoals: [...state.earnedGoals], unlocked: [...state.unlocked], inventory, chest: state.chest.map(bagStack), gold: state.gold };
}

export function characterRecord(id: string, name: string, member: PartyMember): CharacterRecord {
  return { id, name, version: SAVE_VERSION, clan: member.clan, ...toWhelpState(member) };
}

// A seat for a member who plays a guest (its whelp is saved in the session) or a character (the session names it).
export function seatRecord(member: PartyMember, characterId?: string): SeatRecord {
  const colorIndex = WHELP_COLORS.indexOf(member.color);
  return characterId === undefined
    ? { clan: member.clan, colorIndex, member: toWhelpState(member) }
    : { clan: member.clan, colorIndex, characterId };
}

export function shopRecord(shop: Shop): ShopRecord {
  return { gold: shop.gold, stock: shop.stock.map(stackRecord) };
}

export function shopFromRecord(record: ShopRecord): Shop {
  return { gold: record.gold, stock: record.stock.map(bagStack) };
}

export function sessionRecord(
  id: string,
  name: string,
  savedAt: number,
  completed: ReadonlySet<string>,
  seen: ReadonlySet<string>,
  shop: Shop,
  seats: SeatRecord[],
  difficulty: string = DEFAULT_DIFFICULTY,
): SessionRecord {
  return { id, name, savedAt, version: SAVE_VERSION, difficulty, completed: [...completed], seen: [...seen], shop: shopRecord(shop), seats };
}
