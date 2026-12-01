// A true/false flag saved on the device (touch-hide-toggle REQ-HIDE-3). Pure over an injected store, so it runs under the test
// setup and never touches a browser global. A missing, unreadable or blocked store gives the fallback and never throws.

// The part of the Web Storage API a flag needs.
export interface FlagStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const ON = "1";
const OFF = "0";

// The saved flag, or `fallback` when there is no store, nothing saved, the value is not one we wrote, or reading throws.
export function loadFlag(store: FlagStore | null, key: string, fallback = false): boolean {
  try {
    const value = store?.getItem(key);
    return value === ON ? true : value === OFF ? false : fallback;
  } catch {
    return fallback;
  }
}

// Saves the flag. Returns false when it could not be saved (no store, or a blocked or full one); the game goes on either way.
export function saveFlag(store: FlagStore | null, key: string, value: boolean): boolean {
  try {
    if (!store) {
      return false;
    }
    store.setItem(key, value ? ON : OFF);
    return true;
  } catch {
    return false;
  }
}
