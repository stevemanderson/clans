// Pins the saved flag (touch-hide-toggle REQ-HIDE-3): load and save over an injected store, and every way a store can fail.
import { loadFlag, saveFlag, FlagStore } from "../src/state/flag";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function memory(initial: Record<string, string> = {}): FlagStore {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const blocked: FlagStore = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

const KEY = "k";

check("missing value is the fallback (shown)", loadFlag(memory(), KEY) === false);
check("missing value honours a true fallback", loadFlag(memory(), KEY, true) === true);
check("no store is the fallback", loadFlag(null, KEY) === false);
check("a blocked store is the fallback and does not throw", loadFlag(blocked, KEY) === false);
check("a corrupt value is the fallback", loadFlag(memory({ k: "banana" }), KEY) === false);
check("a corrupt value honours a true fallback", loadFlag(memory({ k: "{" }), KEY, true) === true);

const store = memory();
check("save reports success", saveFlag(store, KEY, true) === true);
check("a saved true loads back", loadFlag(store, KEY) === true);
saveFlag(store, KEY, false);
check("a saved false loads back over a true fallback", loadFlag(store, KEY, true) === false);
check("save to a blocked store returns false, no throw", saveFlag(blocked, KEY, true) === false);
check("save with no store returns false", saveFlag(null, KEY, true) === false);

if (failures > 0) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
