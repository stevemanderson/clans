// Pins the saved formats and the store (Persistence 01): a good session and character are accepted and survive JSON, each wrong field is
// refused naming the field, old versions upgrade and newer ones are refused, the store wrappers never throw, the browser store falls
// back, and the reference document is current. Pure state only, so no Phaser or browser is loaded.
import { largestMaxHpBonus } from "../src/state/passives";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createBrowserStore, createLocalStore, StorageLike } from "../src/storage/browserStore";
import { renderSavedDataDoc } from "../src/config/saved-data-doc";
import { MAX_CHARACTERS, MAX_SESSIONS, NAME_MAX, SAVED_FIELDS, SAVE_VERSION } from "../src/config/save";
import { itemDef } from "../src/config/items";
import { stageBonus } from "../src/state/stage";
import { createParty } from "../src/state/party";
import { createShop } from "../src/state/shop";
import { addItem } from "../src/state/inventory";
import {
  characterRecord, fromWhelpState, loadCharacter, loadSession, retireIds, retireItems, seatRecord, sessionRecord, shopFromRecord,
  UpgradeStep, upgradeRecord, validateCharacter, validateSession, SessionRecord, CharacterRecord, RecordKind,
} from "../src/state/save";
import {
  listCharactersIn, listSessionsIn, loadCharacterFrom, loadSessionFrom, removeFrom, saveCharacterTo, saveSessionTo, SaveStore,
} from "../src/state/saveStore";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

// A party of a drone with gear in its bag and chest, and a mystic.
function goodSession(): SessionRecord {
  const party = createParty(["keyboard", "pad0"], ["drone", "mystic"]);
  addItem(party[0].inventory, itemDef("whelp-scale"), 7);
  party[0].chest[3] = { item: itemDef("sword"), count: 1 };
  party[0].gold = 12;
  party[0].stats.hp = 3;
  party[1].skill = "heal";
  party[0].unlocked.push("power-swipe");
  party[0].earnedGoals.push("training-ground:defeat-all-monsters");
  return sessionRecord("s-1", "Friday group", 1_700_000_000_000, new Set(["training-ground"]), new Set(["blob"]), createShop(), [
    seatRecord(party[0]),
    seatRecord(party[1], "c-1"),
  ]);
}
function goodCharacter(): CharacterRecord {
  const m = createParty(["keyboard"], ["cursed"])[0];
  m.skill = "raise-dead";
  m.unlocked.push("raise-dead");
  m.earnedGoals.push("brute-den:defeat-the-boss");
  m.stats.level = 4;
  m.chest[0] = { item: itemDef("wooden-shield"), count: 1 };
  return characterRecord("c-1", "Ember", m);
}

// REQ-PER-1 and 2: good records are accepted, and survive a round trip through JSON.
{
  const s = goodSession();
  const vs = validateSession(clone(s));
  check("a good session is accepted", vs.ok, vs.ok ? "" : vs.reason);
  check("a session survives a JSON round trip unchanged", JSON.stringify(clone(s)) === JSON.stringify(s) && vs.ok && JSON.stringify(vs.record) === JSON.stringify(s));
  const c = goodCharacter();
  const vc = validateCharacter(clone(c));
  check("a good character is accepted", vc.ok, vc.ok ? "" : vc.reason);
  check("a character survives a JSON round trip unchanged", vc.ok && JSON.stringify(vc.record) === JSON.stringify(c));
  check("a session holds the shared state and one entry per seat", s.completed[0] === "training-ground" && s.seen[0] === "blob" && s.seats.length === 2 && s.seats[0].member !== undefined && s.seats[1].characterId === "c-1");
  const back = fromWhelpState(c, c.clan);
  check("a character's state comes back as items from the tables", back.inventory.equipped.weapon?.id === "bow" && back.skill === "raise-dead" && back.stats.level === 4);
  check("a restored shop holds the same stock", shopFromRecord(s.shop).stock.filter((x) => x).length === s.shop.stock.filter((x) => x).length);
}

// REQ-PER-3: one wrong field at a time, each refused naming the field.
function refuses(name: string, kind: "session" | "character", edit: (r: any) => void, field: string): void {
  const r: any = kind === "session" ? goodSession() : goodCharacter();
  edit(r);
  const v: any = (kind === "session" ? validateSession : validateCharacter)(clone(r));
  check(`${kind}: ${name} is refused naming ${field}`, v.ok === false && v.field === field && v.reason.startsWith(field), v.ok ? "accepted" : v.reason);
}
refuses("an unknown clan", "character", (r) => (r.clan = "nope"), "clan");
refuses("a skill the clan does not have", "character", (r) => (r.skill = "heal"), "skill");
refuses("an unknown item in the bag", "character", (r) => (r.inventory.bag[0] = { item: "nope", count: 1 }), "inventory.bag[0].item");
refuses("a stack over its limit", "character", (r) => (r.inventory.bag[0] = { item: "sword", count: 2 }), "inventory.bag[0].count");
refuses("an unknown item in the chest", "character", (r) => (r.chest[1] = { item: "nope", count: 1 }), "chest[1].item");
refuses("an item in the wrong slot", "character", (r) => (r.inventory.equipped.head = "sword"), "inventory.equipped.head");
refuses("a two-hander in one slot only", "character", (r) => (r.inventory.equipped.offHand = null), "inventory.equipped.offHand");
refuses("a non-weapon in the weapon slot", "character", (r) => (r.inventory.equipped = { ...r.inventory.equipped, weapon: "frost-shield", offHand: null }), "inventory.equipped.weapon");
{
  const bare: any = goodCharacter();
  bare.inventory.equipped = { ...bare.inventory.equipped, weapon: null, offHand: null };
  const v = validateCharacter(clone(bare));
  check("character: no weapon is accepted (the whelp is unarmed)", v.ok, v.ok ? "" : v.reason);
}
refuses("a wrong bag size", "character", (r) => r.inventory.bag.pop(), "inventory.bag");
refuses("a level out of range", "character", (r) => (r.stats.level = 0), "stats.level");
refuses("a fractional level", "character", (r) => (r.stats.level = 1.5), "stats.level");
refuses("hp over max", "character", (r) => (r.stats.hp = r.stats.maxHp + stageBonus(1000).maxHp + largestMaxHpBonus() + 1), "stats.hp");
check("a full-HP character in a later stage loads (the stage's Max HP is not stored)", (() => { const r: any = goodCharacter(); r.stats.level = 25; r.stats.hp = r.stats.maxHp + stageBonus(25).maxHp; return validateCharacter(r).ok; })());
refuses("hp over max plus the largest stage bonus", "character", (r) => { r.stats.hp = r.stats.maxHp + stageBonus(1000).maxHp + largestMaxHpBonus() + 1; }, "stats.hp");
check("hp above the stage's total is trimmed on load, not refused", (() => { const r: any = goodCharacter(); r.stats.level = 1; r.stats.hp = r.stats.maxHp + stageBonus(1000).maxHp; const v: any = validateCharacter(clone(r)); return v.ok && fromWhelpState(v.record, v.record.clan).stats.hp === r.stats.maxHp; })());
refuses("a sex that is not male or female", "character", (r) => (r.sex = "other"), "sex");
refuses("a missing sex", "character", (r) => delete r.sex, "sex");
refuses("a guest seat's sex that is not male or female", "session", (r) => (r.seats[0].member.sex = "other"), "seats[0].member.sex");
check("a version 3 character carrying a bought skill keeps it unlocked", (() => { const r: any = clone(goodCharacter()); delete r.unlocked; r.version = 3; const l: any = loadCharacter(r); return l.ok && l.record.unlocked.join() === "raise-dead" && l.record.skill === "raise-dead"; })());
check("a version 3 character on its starting skill has bought nothing", (() => { const r: any = clone(goodCharacter()); delete r.unlocked; r.skill = "fireball"; r.version = 3; const l: any = loadCharacter(r); return l.ok && l.record.unlocked.length === 0; })());
check("a version 3 guest keeps its skill unlocked", (() => { const r: any = clone(goodSession()); r.seats[0].clan = "mystic"; const m = r.seats[0].member; m.skill = "haste"; delete m.unlocked; r.version = 3; const l: any = loadSession(r); return l.ok && l.record.seats[0].member.unlocked.join() === "haste"; })());
check("a carried skill whose node is paid is unlocked on load", (() => { const r: any = goodCharacter(); r.unlocked = []; const v: any = validateCharacter(clone(r)); return v.ok && v.record.unlocked.join() === "raise-dead"; })());
refuses("a node of another clan's tree", "character", (r) => (r.unlocked = ["haste"]), "unlocked[0]");
check("a version 2 character loads with no earned goals", (() => { const r: any = clone(goodCharacter()); delete r.earnedGoals; r.version = 2; const l: any = loadCharacter(r); return l.ok && l.record.earnedGoals.length === 0 && l.record.version === SAVE_VERSION; })());
check("a version 2 session's guest loads with no earned goals", (() => { const r: any = clone(goodSession()); delete r.seats[0].member.earnedGoals; r.version = 2; const l: any = loadSession(r); return l.ok && l.record.seats[0].member.earnedGoals.length === 0; })());
check("a goal of a Trial that has gone still loads", (() => { const r: any = goodCharacter(); r.earnedGoals = ["removed map:defeat-the-boss"]; return validateCharacter(r).ok; })());
refuses("an unknown goal type", "character", (r) => (r.earnedGoals = ["brute-den:win"]), "earnedGoals[0]");
refuses("a goal with no Trial", "character", (r) => (r.earnedGoals = [":defeat-the-boss"]), "earnedGoals[0]");
refuses("a goal earned twice", "character", (r) => (r.earnedGoals = ["a:defeat-the-boss", "a:defeat-the-boss"]), "earnedGoals[1]");
check("a version 2 character round-trips with its sex", (() => { const r: any = goodCharacter(); r.sex = "female"; const v: any = validateCharacter(clone(r)); return v.ok && v.record.sex === "female"; })());
check("a version 1 character loads as male", (() => { const r: any = clone(goodCharacter()); delete r.sex; r.version = 1; const l: any = loadCharacter(r); return l.ok && l.record.sex === "male" && l.record.version === SAVE_VERSION; })());
check("a version 1 session's guest seats load as male", (() => { const r: any = clone(goodSession()); r.version = 1; for (const s of r.seats) { if (s.member) delete s.member.sex; } const l: any = loadSession(r); return l.ok && l.record.seats.every((s: any) => !s.member || s.member.sex === "male"); })());
refuses("negative gold", "character", (r) => (r.gold = -1), "gold");
refuses("gold that is text", "character", (r) => (r.gold = "9"), "gold");
refuses("a long name", "character", (r) => (r.name = "x".repeat(NAME_MAX + 1)), "name");
refuses("an empty name", "character", (r) => (r.name = "  "), "name");
refuses("a name with markup", "character", (r) => (r.name = "<b>hi</b>"), "name");
refuses("a name with a newline", "character", (r) => (r.name = "a\nb"), "name");
refuses("an id with a slash", "character", (r) => (r.id = "a/b"), "id");
refuses("an unknown version", "character", (r) => (r.version = 0), "version");
refuses("an unknown field", "character", (r) => (r.extra = 1), "extra");
refuses("a missing field", "character", (r) => delete r.gold, "gold");
refuses("an unknown Trial", "session", (r) => (r.completed = ["nope"]), "completed[0]");
refuses("a Trial listed twice", "session", (r) => (r.completed = ["training-ground", "training-ground"]), "completed[1]");
refuses("an unknown enemy type", "session", (r) => (r.seen = ["nope"]), "seen[0]");
refuses("an unknown difficulty", "session", (r) => (r.difficulty = "brutal"), "difficulty");
refuses("an unknown clan on a seat", "session", (r) => (r.seats[1].clan = "nope"), "seats[1].clan");
refuses("a colour out of range", "session", (r) => (r.seats[0].colorIndex = 9), "seats[0].colorIndex");
refuses("two seats on one colour", "session", (r) => (r.seats[1].colorIndex = r.seats[0].colorIndex), "seats[1].colorIndex");
refuses("a seat with both a character and a member", "session", (r) => (r.seats[0].characterId = "c-9"), "seats[0]");
refuses("two seats with one character", "session", (r) => { r.seats[0] = { clan: "drone", colorIndex: 0, characterId: "c-1" }; }, "seats[0].characterId".replace("0", "1"));
refuses("a seat with neither", "session", (r) => delete r.seats[0].member, "seats[0]");
refuses("no seats", "session", (r) => (r.seats = []), "seats");
refuses("five seats", "session", (r) => (r.seats = [0, 1, 2, 3, 4].map(() => r.seats[0])), "seats");
refuses("an unknown item in a guest's bag", "session", (r) => (r.seats[0].member.inventory.bag[2] = { item: "nope", count: 1 }), "seats[0].member.inventory.bag[2].item");
refuses("a bad guest stat", "session", (r) => (r.seats[0].member.stats.attack = -1), "seats[0].member.stats.attack");
refuses("a bad shop stock item", "session", (r) => (r.shop.stock[0] = { item: "nope", count: 1 }), "shop.stock[0].item");
refuses("a bad shop gold", "session", (r) => (r.shop.gold = 1.5), "shop.gold");
refuses("a session name too long", "session", (r) => (r.name = "x".repeat(99)), "name");
refuses("a bad saved time", "session", (r) => (r.savedAt = -5), "savedAt");
check("a record that is not an object is refused", !validateSession("hi").ok && !validateCharacter(null).ok && !validateSession([]).ok);
check("a refusal loads nothing: the checker returns no record", (() => { const r: any = goodCharacter(); r.gold = -1; const v: any = validateCharacter(r); return v.record === undefined; })());

// REQ-PER-4: upgrade step by step, refuse newer.
{
  const steps = {
    character: {
      1: ((r) => ({ ...r, gold: 5 })) as UpgradeStep,
      2: ((r) => ({ ...r, name: `${r.name}!` })) as UpgradeStep,
    },
    session: {},
  };
  const old: any = goodCharacter();
  old.version = 1;
  old.gold = 0;
  const up = upgradeRecord(old, "character", steps, 3);
  check("an older version is upgraded through each step to the current one", up.ok && up.record.version === 3 && up.record.gold === 5 && up.record.name === "Ember!");
  check("upgrading does not change what it was given", old.version === 1 && old.gold === 0);
  const newer = upgradeRecord({ ...old, version: 4 }, "character", steps, 3);
  check("a newer version is refused naming the version", !newer.ok && newer.field === "version" && /newer/.test(newer.reason));
  const gap = upgradeRecord({ ...old, version: 1 }, "character", { character: { 2: steps.character[2] }, session: {} }, 3);
  check("a version with no step is refused", !gap.ok && gap.field === "version");
  const boom = upgradeRecord(old, "character", { character: { 1: () => { throw new Error("x"); } }, session: {} }, 2);
  check("a step that throws is refused, not thrown", !boom.ok && boom.field === "version");
  check("a version that is not a number is refused", !upgradeRecord({ version: "1" }, "session").ok && !upgradeRecord({}, "session").ok);
  const cur: any = goodCharacter();
  check("the current version passes through the real upgrader", loadCharacter(clone(cur)).ok);
  check("a newer version is refused by loading", !loadCharacter({ ...clone(cur), version: SAVE_VERSION + 1 }).ok && !loadSession({ ...clone(goodSession()), version: SAVE_VERSION + 1 }).ok);
  check("a record of version 0 is refused by loading", !loadCharacter({ ...clone(cur), version: 0 }).ok);
}

// A game update that removes an item or Trial: the helpers map it to a replacement or remove it.
{
  const s: any = clone(goodSession());
  s.completed = ["gone", "training-ground"];
  s.seats[0].member.inventory.bag[1] = { item: "old-sword", count: 1 };
  s.seats[0].member.chest[0] = { item: "old-bow", count: 1 };
  s.shop.stock[0] = { item: "old-sword", count: 1 };
  const out: any = retireIds(retireItems(s, { "old-sword": "sword", "old-bow": null }), "completed", { gone: "training-ground" });
  check("a removed item is mapped to its replacement in a bag and the shop", out.seats[0].member.inventory.bag[1].item === "sword" && out.shop.stock[0].item === "sword");
  check("a removed item with no replacement leaves an empty cell", out.seats[0].member.chest[0] === null);
  check("a removed Trial is mapped and not listed twice", JSON.stringify(out.completed) === JSON.stringify(["training-ground"]));
  const mapped = validateSession(out);
  check("the mapped session loads", mapped.ok, mapped.ok ? "" : mapped.reason);
  const c: any = clone(goodCharacter());
  c.inventory.equipped = { ...c.inventory.equipped, weapon: "old-bow", offHand: "old-bow" };
  const fixed: any = retireItems(c, { "old-bow": "bow" });
  check("equipped slots are mapped too", fixed.inventory.equipped.weapon === "bow" && fixed.inventory.equipped.offHand === "bow" && validateCharacter(fixed).ok);
}

// REQ-PER-5: the store wrappers, over an injected store.
function memoryStore(): SaveStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  const k = (kind: RecordKind, id: string): string => `${kind}/${id}`;
  return {
    data,
    async load(kind, id) { return data.get(k(kind, id)); },
    async save(kind, id, r) { data.set(k(kind, id), r); },
    async list(kind) { return [...data.entries()].filter(([key]) => key.startsWith(`${kind}/`)).map(([, v]) => v); },
    async remove(kind, id) { data.delete(k(kind, id)); },
  };
}
const throwing: SaveStore = {
  async load() { throw new Error("SecurityError"); },
  async save() { throw new Error("QuotaExceededError"); },
  async list() { throw new Error("SecurityError"); },
  async remove() { throw new Error("SecurityError"); },
};

async function storeTests(): Promise<void> {
  const store = memoryStore();
  check("save then load a session", (await saveSessionTo(store, goodSession())).ok && JSON.stringify((await loadSessionFrom(store, "s-1") as any).value) === JSON.stringify(goodSession()));
  check("save then load a character", (await saveCharacterTo(store, goodCharacter())).ok && (await loadCharacterFrom(store, "c-1")).ok);
  const sessions = await listSessionsIn(store);
  const chars = await listCharactersIn(store);
  check("list gives each kind its own records", sessions.ok && sessions.value.records.length === 1 && chars.ok && chars.value.records.length === 1);
  check("saving the same id again replaces it", (await saveSessionTo(store, { ...goodSession(), name: "Renamed" })).ok && (await listSessionsIn(store) as any).value.records.length === 1 && (await loadSessionFrom(store, "s-1") as any).value.name === "Renamed");
  const missing = await loadSessionFrom(store, "nope");
  check("a missing record gives a message", !missing.ok && missing.message.length > 0);
  check("remove deletes it", (await removeFrom(store, "session", "s-1")).ok && !(await loadSessionFrom(store, "s-1")).ok);

  const bad = { ...goodCharacter(), id: "c-bad", gold: -1 };
  const refusedSave = await saveCharacterTo(store, bad);
  check("a bad record is refused on save naming the field, and nothing is written", !refusedSave.ok && /gold/.test(refusedSave.message) && !store.data.has("character/c-bad"));
  store.data.set("character/edited", { ...clone(goodCharacter()), id: "edited", clan: "nope" });
  const mixed = await listCharactersIn(store);
  check("an edited record loads as a message and the good ones still list", mixed.ok && mixed.value.records.length === 1 && mixed.value.problems.length === 1 && /clan/.test(mixed.value.problems[0]));
  const edited = await loadCharacterFrom(store, "edited");
  check("loading an edited record is refused with the field and loads nothing", !edited.ok && /clan/.test(edited.message));
  store.data.set("character/newer", { ...clone(goodCharacter()), id: "newer", version: 99 });
  check("a newer version in the store is refused", !(await loadCharacterFrom(store, "newer")).ok);

  const full = memoryStore();
  for (let i = 0; i < MAX_SESSIONS; i++) {
    await saveSessionTo(full, { ...goodSession(), id: `s-${i}` });
  }
  check("a new session past the limit is refused with a message", !(await saveSessionTo(full, { ...goodSession(), id: "extra" })).ok);
  check("an existing session can still be saved at the limit", (await saveSessionTo(full, { ...goodSession(), id: "s-0" })).ok);
  const fullChars = memoryStore();
  for (let i = 0; i < MAX_CHARACTERS; i++) {
    await saveCharacterTo(fullChars, { ...goodCharacter(), id: `c-${i}` });
  }
  check("a new character past the limit is refused", !(await saveCharacterTo(fullChars, { ...goodCharacter(), id: "extra" })).ok);

  const t1 = await saveSessionTo(throwing, goodSession());
  const t2 = await loadSessionFrom(throwing, "s-1");
  const t3 = await listCharactersIn(throwing);
  const t4 = await removeFrom(throwing, "session", "s-1");
  check("a store that throws gives messages and never throws", !t1.ok && !t2.ok && !t3.ok && !t4.ok && t1.message.length > 0);
}

// The browser store: local storage keys, and the fallback from IndexedDB.
function fakeStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}
async function browserTests(): Promise<void> {
  const ls = fakeStorage();
  const local = createLocalStore(ls);
  await saveCharacterTo(local, goodCharacter());
  await saveSessionTo(local, goodSession());
  check("local storage keeps a record under a prefixed key", [...ls.map.keys()].sort().join() === "clans.save.character.c-1,clans.save.session.s-1");
  check("local storage lists one kind only", (await local.list("character")).length === 1);
  ls.map.set("clans.save.character.junk", "{not json");
  const withJunk = await listCharactersIn(local);
  check("text that is not JSON is a message, and the rest still list", withJunk.ok && withJunk.value.records.length === 1 && withJunk.value.problems.length === 1);
  await local.remove("character", "c-1");
  check("local storage removes a record", ls.map.get("clans.save.character.c-1") === undefined);

  const blockedFactory = { open: () => { const req: any = {}; setTimeout(() => req.onerror?.(), 0); return req; } } as unknown as IDBFactory;
  const ls2 = fakeStorage();
  const fallback = createBrowserStore({ indexedDB: () => blockedFactory, localStorage: () => ls2 });
  check("with IndexedDB blocked, a save goes to local storage", (await saveCharacterTo(fallback, goodCharacter())).ok && ls2.map.size === 1 && (await loadCharacterFrom(fallback, "c-1")).ok);
  const noIdb = createBrowserStore({ indexedDB: () => { throw new Error("SecurityError"); }, localStorage: () => ls2 });
  check("with IndexedDB access throwing, it uses local storage", (await loadCharacterFrom(noIdb, "c-1")).ok);
  const nothing = createBrowserStore({ indexedDB: () => undefined, localStorage: () => { throw new Error("SecurityError"); } });
  const none = await saveCharacterTo(nothing, goodCharacter());
  check("with no storage at all, a save gives a message and does not throw", !none.ok && none.message.length > 0);
  const fullDisk = fakeStorage();
  fullDisk.setItem = () => { throw new Error("QuotaExceededError"); };
  check("a full local storage gives a message and does not throw", !(await saveCharacterTo(createLocalStore(fullDisk), goodCharacter())).ok);
}

// REQ-PER-20: the reference document is current, and lists exactly the fields a record holds.
function paths(v: unknown, at: string, out: Set<string>): void {
  if (Array.isArray(v)) {
    v.forEach((x) => { out.add(`${at}[]`); paths(x, `${at}[]`, out); });
  } else if (typeof v === "object" && v !== null) {
    for (const [k, x] of Object.entries(v)) {
      const p = at ? `${at}.${k}` : k;
      const generic = at.endsWith("inventory.equipped") ? `${at}.<slot>` : p;
      out.add(generic);
      paths(x, generic, out);
    }
  }
}
{
  const doc = readFileSync(resolve(process.cwd(), "references/documents/saved-data.md"), "utf8");
  check("generating the doc twice gives the same text", renderSavedDataDoc() === renderSavedDataDoc());
  check("references/documents/saved-data.md matches the field table (run npm run saved-data:doc if this fails)", doc === renderSavedDataDoc());
  for (const kind of ["session", "character"] as const) {
    const held = new Set<string>();
    paths(kind === "session" ? goodSession() : goodCharacter(), "", held);
    if (kind === "session") {
      // The sample session has a guest and a character seat, so both seat shapes are held.
      check("the session sample holds both seat shapes", held.has("seats[].member") && held.has("seats[].characterId"));
    }
    const listed = new Set(SAVED_FIELDS.filter((f) => f.record === kind).map((f) => f.path));
    const unlisted = [...held].filter((p) => !listed.has(p));
    const unheld = [...listed].filter((p) => !held.has(p));
    check(`the ${kind} field table lists every field a record holds`, unlisted.length === 0, unlisted.join(", "));
    check(`the ${kind} field table lists no field a record lacks`, unheld.length === 0, unheld.join(", "));
  }
}

await storeTests();
await browserTests();

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All save checks passed");
