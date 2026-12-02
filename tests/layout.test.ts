// Pins the control layout (controls-remap): assign with steal, the reserved sets, the kept actions, load and save over an injected store,
// the override layer that KEYBOARD_BINDINGS and gamepadButtonIndex read, and the prompts.
import { DEFAULT_KEYBOARD_BINDINGS, KEYBOARD_BINDINGS, LayoutSource, gamepadButtonIndex, setLayoutSource } from "../src/config/input";
import {
  KEYBOARD_STORE_KEY,
  KEY_ACTIONS,
  KeyLayout,
  LayoutStore,
  PAD_ACTIONS,
  assignKey,
  assignPad,
  clearKeyLayout,
  clearPadLayout,
  defaultKeyLayout,
  defaultPadLayout,
  joinPrompt,
  keysText,
  loadKeyLayout,
  loadPadLayout,
  padButtonName,
  padStoreKey,
  padText,
  sanitizeKeyLayout,
  sanitizePadLayout,
  saveKeyLayout,
  savePadLayout,
  startPrompt,
} from "../src/state/layout";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const KNOWN = new Set(["UP", "DOWN", "LEFT", "RIGHT", "W", "A", "S", "D", "SPACE", "J", "K", "F", "G", "H", "ESC", "I", "ENTER", "E", "X", "BACKSPACE", "Q", "R", "F5", "F11", "F12", "L"]);
const isKey = (name: string): boolean => KNOWN.has(name);

function memory(initial: Record<string, string> = {}): LayoutStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
const blocked: LayoutStore = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

const STANDARD = "Xbox Wireless Controller (STANDARD GAMEPAD)";
const SN30 = "8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)";

// REQ-REMAP-2: the lists.
check("the keyboard remaps the directions and every button action", ["up", "down", "left", "right", "attack", "menu", "confirm", "cancel", "tabPrev", "tabNext"].every((a) => KEY_ACTIONS.includes(a as never)));
check("the pad has no direction to remap", !PAD_ACTIONS.some((a) => ["up", "down", "left", "right"].includes(a)));
check("the default key layout is the table's", JSON.stringify(defaultKeyLayout().attack) === JSON.stringify(DEFAULT_KEYBOARD_BINDINGS.attack));

// REQ-REMAP-3: assign.
const base = defaultKeyLayout();
const toK = assignKey(base, "attack", "L");
check("assign replaces every key the action had", JSON.stringify(toK.layout.attack) === '["L"]' && toK.refused === null);
check("assign does not change the layout it was given", JSON.stringify(base.attack) === JSON.stringify(DEFAULT_KEYBOARD_BINDINGS.attack));
const steal = assignKey(base, "attack", "K");
check("a key another action had is taken from it", steal.layout.skill.length === 0 && steal.layout.attack[0] === "K", JSON.stringify(steal.layout.skill));
check("an action may end with none", keysText(steal.layout.skill) === "none");
check("Space no longer attacks after the remap", !steal.layout.attack.includes("SPACE"));
const stealOneOfTwo = assignKey(base, "attack", "ESC");
check("stealing one of two keys leaves the other", JSON.stringify(stealOneOfTwo.layout.menu) === '["I"]' && stealOneOfTwo.refused === null);

// REQ-REMAP-4: kept actions.
const lastConfirm = assignKey(assignKey(base, "attack", "ENTER").layout, "attack", "E");
check("taking confirm's last key is refused with a line", lastConfirm.refused !== null && /Confirm/.test(lastConfirm.refused ?? ""), lastConfirm.refused ?? "");
check("a refused assign changes nothing", JSON.stringify(lastConfirm.layout) === JSON.stringify(assignKey(base, "attack", "ENTER").layout));
const lastPad = assignPad(defaultPadLayout(STANDARD), "attack", 0);
check("taking confirm's only pad button is refused", lastPad.refused !== null && lastPad.layout.confirm === 0 && lastPad.layout.attack === 7);
const padSteal = assignPad(defaultPadLayout(STANDARD), "attack", 2);
check("a pad button another action had is taken from it", padSteal.layout.skill === null && padSteal.layout.attack === 2 && padText(STANDARD, padSteal.layout.skill) === "none");

// REQ-REMAP-6: reserved.
for (const key of ["F5", "F11", "F12"]) {
  const r = assignKey(base, "attack", key);
  check(`${key} cannot be assigned`, r.refused !== null && r.layout === base);
}
for (const button of [12, 13, 14, 15, 16]) {
  const r = assignPad(defaultPadLayout(STANDARD), "attack", button);
  check(`pad button ${button} cannot be assigned`, r.refused !== null && r.layout.attack === 7);
}

// REQ-REMAP-7: load and save.
const store = memory();
check("nothing saved loads the default", JSON.stringify(loadKeyLayout(store, isKey)) === JSON.stringify(defaultKeyLayout()));
saveKeyLayout(store, steal.layout);
check("a saved keyboard layout loads back", JSON.stringify(loadKeyLayout(store, isKey)) === JSON.stringify(steal.layout));
check("a corrupt store gives the default", JSON.stringify(loadKeyLayout(memory({ [KEYBOARD_STORE_KEY]: "{nope" }), isKey)) === JSON.stringify(defaultKeyLayout()));
check("an unknown action gives the default", loadKeyLayout(memory({ [KEYBOARD_STORE_KEY]: JSON.stringify({ ...base, dance: ["K"] }) }), isKey).attack.length === 2);
check("an unknown key gives the default", sanitizeKeyLayout({ ...base, attack: ["NOPE"] }, isKey) === null);
check("a reserved key in a saved layout gives the default", sanitizeKeyLayout({ ...base, attack: ["F5"] }, isKey) === null);
check("a saved layout with no menu key gives the default", sanitizeKeyLayout({ ...base, menu: [] }, isKey) === null);
check("a missing action gives the default", sanitizeKeyLayout({ up: ["UP"] }, isKey) === null);
check("an array is not a layout", sanitizeKeyLayout([], isKey) === null && sanitizePadLayout([]) === null && sanitizeKeyLayout(null, isKey) === null);
check("a blocked store loads the default and does not throw", JSON.stringify(loadKeyLayout(blocked, isKey)) === JSON.stringify(defaultKeyLayout()));
check("saving to a blocked store returns false and does not throw", saveKeyLayout(blocked, base) === false && savePadLayout(blocked, STANDARD, defaultPadLayout(STANDARD)) === false);
check("saving with no store returns false", saveKeyLayout(null, base) === false);
clearKeyLayout(blocked);
clearPadLayout(blocked, STANDARD);
check("clearing a blocked store does not throw", true);

// A pad layout is saved under the pad's id: a model keeps it in any slot.
const padStore = memory();
savePadLayout(padStore, STANDARD, padSteal.layout);
check("a pad layout loads back for the same id", loadPadLayout(padStore, STANDARD).attack === 2);
check("another model keeps its own defaults", loadPadLayout(padStore, SN30).attack === 9);
check("a pad layout is stored under its id", padStore.data.has(padStoreKey(STANDARD)) && !padStore.data.has(KEYBOARD_STORE_KEY));
check("a corrupt pad layout gives the default", loadPadLayout(memory({ [padStoreKey(STANDARD)]: "[1" }), STANDARD).attack === 7);
check("a pad layout naming a D-pad button gives the default", sanitizePadLayout({ ...defaultPadLayout(STANDARD), attack: 12 }) === null);
check("a pad layout with the same button twice gives the default", sanitizePadLayout({ ...defaultPadLayout(STANDARD), attack: 0 }) === null);
check("an unknown pad starts from the standard layout", JSON.stringify(defaultPadLayout("Mystery pad")) === JSON.stringify(defaultPadLayout(STANDARD)));
check("the SN30 starts from its own profile", defaultPadLayout(SN30).menu === 11 && defaultPadLayout(SN30).skill === 3);

// REQ-REMAP-10: reset removes the saved layout.
clearKeyLayout(store);
clearPadLayout(padStore, STANDARD);
check("reset removes the saved keyboard layout", !store.data.has(KEYBOARD_STORE_KEY) && JSON.stringify(loadKeyLayout(store, isKey)) === JSON.stringify(defaultKeyLayout()));
check("reset removes the saved pad layout", loadPadLayout(padStore, STANDARD).attack === 7);

// REQ-REMAP-8: the override layer.
check("with no source the lookups give the defaults", KEYBOARD_BINDINGS.attack.includes("SPACE") && gamepadButtonIndex(STANDARD, "attack") === 7);
let keyLayout: KeyLayout = steal.layout;
const source: LayoutSource = {
  keyboard: (action) => keyLayout[action as keyof KeyLayout] ?? null,
  pad: (id, action) => (id === STANDARD && action in padSteal.layout ? padSteal.layout[action as keyof typeof padSteal.layout] : undefined),
};
setLayoutSource(source);
check("KEYBOARD_BINDINGS returns the layout", JSON.stringify(KEYBOARD_BINDINGS.attack) === '["K"]' && KEYBOARD_BINDINGS.skill.length === 0);
keyLayout = defaultKeyLayout();
check("KEYBOARD_BINDINGS follows a changed layout", KEYBOARD_BINDINGS.attack.includes("SPACE"));
check("gamepadButtonIndex returns the pad's layout", gamepadButtonIndex(STANDARD, "attack") === 2 && gamepadButtonIndex(STANDARD, "skill") === null);
check("gamepadButtonIndex leaves the D-pad on the table", gamepadButtonIndex(STANDARD, "up") === 12);
check("another pad model is not changed", gamepadButtonIndex(SN30, "attack") === 9);
setLayoutSource(null);
check("with the source removed the defaults return", gamepadButtonIndex(STANDARD, "attack") === 7);

// REQ-REMAP-9: prompts.
check("the default join prompt is as it was", joinPrompt(false, padText("", 0), keysText(defaultKeyLayout().confirm)) === "Join: A on a joystick, or Enter or E on the keyboard");
check("a remapped confirm shows in the join prompt", joinPrompt(false, "A", keysText(assignKey(base, "confirm", "F").layout.confirm)) === "Join: A on a joystick, or F on the keyboard");
check("the touch join prompt names USE", joinPrompt(true, "A", "Enter or E") === "Join: USE, A on a joystick, or Enter or E");
check("an unbound action reads none in a prompt", startPrompt("none", keysText([])) === "Start: any joined device presses none (none)");
check("pad buttons are named by the model", padButtonName(SN30, 11) === "Start" && padButtonName(STANDARD, 9) === "Start" && padButtonName(STANDARD, 3) === "Y" && padButtonName(SN30, 2) === "Button 2");

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
