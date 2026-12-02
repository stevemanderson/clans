// The browser's store (Persistence 01, REQ-PER-5): IndexedDB, or local storage when IndexedDB is blocked or missing. Records are plain
// JSON in both. Nothing here runs at import time and every browser global is injected, so the tests give it fakes. A call that
// fails rejects, and the wrappers in state/saveStore.ts turn that into a message.
import { SAVE_DB_NAME, SAVE_KEY_PREFIX } from "../config/save";
import type { RecordKind } from "../state/save";
import type { SaveStore } from "../state/saveStore";

// The part of the Web Storage API the local store needs, with key enumeration for list.
export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// Local storage keeps `<prefix><kind>.<id>` to the record as JSON text.
export function createLocalStore(storage: StorageLike, prefix: string = SAVE_KEY_PREFIX): SaveStore {
  const keyOf = (kind: RecordKind, id: string): string => `${prefix}${kind}.${id}`;
  return {
    async load(kind, id) {
      const text = storage.getItem(keyOf(kind, id));
      try {
        return text === null ? undefined : JSON.parse(text);
      } catch {
        // Text that is not JSON is passed on as it is, so loading refuses it with a reason, as a listing does.
        return null;
      }
    },
    async save(kind, id, record) {
      storage.setItem(keyOf(kind, id), JSON.stringify(record));
    },
    async list(kind) {
      const start = `${prefix}${kind}.`;
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k?.startsWith(start)) {
          keys.push(k);
        }
      }
      const out: unknown[] = [];
      for (const k of keys) {
        try {
          out.push(JSON.parse(storage.getItem(k) ?? "null"));
        } catch {
          // Text that is not JSON is passed on as it is, so the listing reports it and the others still load.
          out.push(null);
        }
      }
      return out;
    },
    async remove(kind, id) {
      storage.removeItem(keyOf(kind, id));
    },
  };
}

const STORE_NAMES: Record<RecordKind, string> = { session: "sessions", character: "characters" };

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

function opened(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, 1);
    req.onupgradeneeded = () => {
      for (const store of Object.values(STORE_NAMES)) {
        if (!req.result.objectStoreNames.contains(store)) {
          req.result.createObjectStore(store, { keyPath: "id" });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB is blocked"));
    req.onblocked = () => reject(new Error("IndexedDB is blocked"));
  });
}

// IndexedDB keeps each record under its own `id`, in one object store per kind. A write waits for its transaction to complete,
// so a full disk rejects here and not later.
export function createIndexedDbStore(factory: IDBFactory, name: string = SAVE_DB_NAME): SaveStore & { ready(): Promise<void> } {
  let db: Promise<IDBDatabase> | null = null;
  const open = (): Promise<IDBDatabase> => (db ??= opened(factory, name));
  async function run<T>(kind: RecordKind, mode: IDBTransactionMode, use: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const tx = (await open()).transaction(STORE_NAMES[kind], mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB write was stopped"));
    });
    // Both outcomes are awaited together, so a failed write never leaves `done` rejected with no one listening.
    const [result] = await Promise.all([request(use(tx.objectStore(STORE_NAMES[kind]))), done]);
    return result;
  }
  return {
    async ready() {
      await open();
    },
    load: (kind, id) => run(kind, "readonly", (s) => s.get(id)),
    async save(kind, id, record) {
      if (typeof record !== "object" || record === null || (record as { id?: unknown }).id !== id) {
        throw new Error("A record is saved under its own id");
      }
      await run(kind, "readwrite", (s) => s.put(record));
    },
    list: (kind) => run(kind, "readonly", (s) => s.getAll()),
    async remove(kind, id) {
      await run(kind, "readwrite", (s) => s.delete(id));
    },
  };
}

// What the browser gives: either may be missing or throw on access (a blocked storage setting throws from the getter).
export interface BrowserGlobals {
  indexedDB?: () => IDBFactory | undefined;
  localStorage?: () => StorageLike | undefined;
}

// IndexedDB first. If it cannot be opened (blocked, private mode, no support) the store uses local storage from then on. With neither,
// every call rejects and the game shows the message and goes on. Only the open failing moves to local storage: an error from one
// record's own write is passed on, so a full database is not hidden by quietly writing somewhere else.
export function createBrowserStore(globals: BrowserGlobals): SaveStore {
  const attempt = <T>(get: (() => T | undefined) | undefined): T | undefined => {
    try {
      return get?.();
    } catch {
      return undefined;
    }
  };
  const factory = attempt(globals.indexedDB);
  const storage = attempt(globals.localStorage);
  const local = storage ? createLocalStore(storage) : null;
  const idb = factory ? createIndexedDbStore(factory) : null;
  let useLocal = idb === null;
  async function pick(): Promise<SaveStore> {
    if (!useLocal && idb) {
      try {
        await idb.ready();
        return idb;
      } catch {
        useLocal = true;
      }
    }
    if (!local) {
      throw new Error("No browser storage is available");
    }
    return local;
  }
  return {
    load: async (k, id) => (await pick()).load(k, id),
    save: async (k, id, r) => (await pick()).save(k, id, r),
    list: async (k) => (await pick()).list(k),
    remove: async (k, id) => (await pick()).remove(k, id),
  };
}

// The real browser's globals, read only when asked.
export function windowGlobals(w: Window = window): BrowserGlobals {
  return { indexedDB: () => w.indexedDB, localStorage: () => w.localStorage };
}
