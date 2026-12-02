// The store interface and the safe way to use it (Persistence 01, REQ-PER-5). A store keeps plain records by kind and id. The functions
// here wrap a store so a record is checked on the way in and out, a bad record in a list does not hide the good ones, and a store that
// throws, is blocked or is full gives a message and never stops the game. Pure over an injected store, so they run under the Node tests.
import { MAX_CHARACTERS, MAX_SESSIONS, SAVE_FAILED_TEXT } from "../config/save";
import { CharacterRecord, Checked, loadCharacter, loadSession, RecordKind, SessionRecord, validateCharacter, validateSession } from "./save";

// Raw records in and out. A store does not look inside a record. Each call may reject, and the wrappers below catch that.
export interface SaveStore {
  load(kind: RecordKind, id: string): Promise<unknown | undefined>;
  save(kind: RecordKind, id: string, record: unknown): Promise<void>;
  // Every record of the kind, in no set order.
  list(kind: RecordKind): Promise<unknown[]>;
  remove(kind: RecordKind, id: string): Promise<void>;
}

// What a wrapper gives back: the result, or a message for the player. Never a throw.
export type StoreResult<T> = { ok: true; value: T } | { ok: false; message: string };

const LIMIT: Record<RecordKind, number> = { session: MAX_SESSIONS, character: MAX_CHARACTERS };
const NOUN: Record<RecordKind, string> = { session: "saved game", character: "character" };

function failed<T>(message: string = SAVE_FAILED_TEXT): StoreResult<T> {
  return { ok: false, message };
}

async function attempt<T>(run: () => Promise<StoreResult<T>>): Promise<StoreResult<T>> {
  try {
    return await run();
  } catch {
    // Blocked storage, a full disk and a broken database all end here, and the game goes on.
    return failed();
  }
}

function refusal(kind: RecordKind, c: { field: string; reason: string }): string {
  return `The ${NOUN[kind]} could not be loaded. ${c.reason}.`;
}

async function loadOne<T>(store: SaveStore, kind: RecordKind, id: string, check: (raw: unknown) => Checked<T>): Promise<StoreResult<T>> {
  return attempt(async () => {
    const raw = await store.load(kind, id);
    if (raw === undefined || raw === null) {
      return failed(`There is no ${NOUN[kind]} "${id}".`);
    }
    const c = check(raw);
    return c.ok ? { ok: true, value: c.record } : failed(refusal(kind, c));
  });
}

async function saveOne<T extends { id: string }>(store: SaveStore, kind: RecordKind, record: T, check: (raw: unknown) => Checked<T>): Promise<StoreResult<null>> {
  // A record that would not load again is never written.
  const c = check(record);
  if (!c.ok) {
    return failed(`The ${NOUN[kind]} was not saved. ${c.reason}.`);
  }
  return attempt(async () => {
    const existing = await store.list(kind);
    const has = existing.some((r) => typeof r === "object" && r !== null && (r as { id?: unknown }).id === record.id);
    if (!has && existing.length >= LIMIT[kind]) {
      return failed(`The ${NOUN[kind]} was not saved: there are ${LIMIT[kind]} already. Remove one first.`);
    }
    await store.save(kind, record.id, JSON.parse(JSON.stringify(c.record)));
    return { ok: true, value: null };
  });
}

// The records that load, and a message for each that did not, so one edited record does not hide the rest.
export interface Listing<T> {
  records: T[];
  problems: string[];
}

async function listAll<T>(store: SaveStore, kind: RecordKind, check: (raw: unknown) => Checked<T>): Promise<StoreResult<Listing<T>>> {
  return attempt(async () => {
    const records: T[] = [];
    const problems: string[] = [];
    for (const raw of await store.list(kind)) {
      const c = check(raw);
      if (c.ok) {
        records.push(c.record);
      } else {
        problems.push(refusal(kind, c));
      }
    }
    return { ok: true, value: { records, problems } };
  });
}

export const loadSessionFrom = (store: SaveStore, id: string): Promise<StoreResult<SessionRecord>> => loadOne(store, "session", id, loadSession);
export const loadCharacterFrom = (store: SaveStore, id: string): Promise<StoreResult<CharacterRecord>> => loadOne(store, "character", id, loadCharacter);
export const saveSessionTo = (store: SaveStore, record: SessionRecord): Promise<StoreResult<null>> => saveOne(store, "session", record, validateSession);
export const saveCharacterTo = (store: SaveStore, record: CharacterRecord): Promise<StoreResult<null>> => saveOne(store, "character", record, validateCharacter);
export const listSessionsIn = (store: SaveStore): Promise<StoreResult<Listing<SessionRecord>>> => listAll(store, "session", loadSession);
export const listCharactersIn = (store: SaveStore): Promise<StoreResult<Listing<CharacterRecord>>> => listAll(store, "character", loadCharacter);

export function removeFrom(store: SaveStore, kind: RecordKind, id: string): Promise<StoreResult<null>> {
  return attempt(async () => {
    await store.remove(kind, id);
    return { ok: true, value: null };
  });
}
