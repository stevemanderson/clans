// Checks for the aim settings (aim-settings): the rule's modes, the choices, saving and loading, and per-device values.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { DEFAULT_AIM_RULE, createAimState, stepAutoAim, steerAim, stepMouseHold } from "../src/state/aim";
import { DEFAULT_AIM_SETTINGS, MOUSE_HOLD_CHOICES, aimFields, aimKind, aimStoreKey, clearAimSettings, loadAimSettings, sanitizeAimSettings, saveAimSettings, stepAimSetting } from "../src/state/aimSettings";
import { MOUSE_AIM_HOLD_SEC } from "../src/config/input";
import type { LayoutStore } from "../src/state/layout";
import { Vec2 } from "../src/state/movement";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const NONE: Vec2 = { x: 0, y: 0 };
const RIGHT: Vec2 = { x: 1, y: 0 };
const LEFT: Vec2 = { x: -1, y: 0 };
const UP: Vec2 = { x: 0, y: -1 };
const STAY = { mode: "stay", autoTurn: true } as const;
const NO_AUTO = { mode: "while used", autoTurn: false } as const;

function memory(): LayoutStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

// REQ-2: stay holds a manual aim past a creature and past movement; while used returns to auto.
{
  const held = stepAutoAim(createAimState(), UP, null, NONE, STAY);
  check("REQ-2: stay takes a manual aim", held.dir.y === -1);
  const later = stepAutoAim(held, null, LEFT, RIGHT, STAY);
  check("REQ-2: stay holds it past a creature and past movement", later === held);
  const next = stepAutoAim(later, RIGHT, null, NONE, STAY);
  check("REQ-2: the next manual aim replaces it", next.dir.x === 1);
  const before = stepAutoAim(createAimState(), null, null, RIGHT, STAY);
  check("REQ-2: before any manual aim, stay follows the movement", before.dir.x === 1 && !before.held);
  const used = stepAutoAim(stepAutoAim(createAimState(), UP, null, NONE), null, LEFT, NONE);
  check("REQ-2: while used goes back to the creature", used.dir.x === -1);
  check("REQ-2: a held aim survives a skill charge's steering", steerAim(held, null, RIGHT).held === true);
}

// REQ-3: auto-turn off follows the movement, then holds.
{
  const a = createAimState();
  check("REQ-3: auto-turn off with a creature in reach follows the movement", stepAutoAim(a, null, LEFT, RIGHT, NO_AUTO).dir.x === 1);
  check("REQ-3: with no movement it holds", stepAutoAim(a, null, LEFT, NONE, NO_AUTO) === a);
  check("REQ-3: a manual aim still wins", stepAutoAim(a, UP, LEFT, RIGHT, NO_AUTO).dir.y === -1);
}

// REQ-4: the chosen hold time goes through stepMouseHold.
for (const hold of MOUSE_HOLD_CHOICES) {
  check(`REQ-4: a ${hold} s hold lasts ${hold} s`, stepMouseHold(0, hold, true, true, false, 0.016) === hold && stepMouseHold(hold, hold, true, false, false, hold) === 0);
}
check("REQ-4: only the keyboard shows the mouse hold", aimFields("keyboard").includes("mouseHoldSec") && !aimFields("pad.X").includes("mouseHoldSec") && !aimFields("touch").includes("mouseHoldSec"));

// REQ-8: the defaults are the shared rule.
check("REQ-8: the default rule is while used with auto-turn on", DEFAULT_AIM_RULE.mode === "while used" && DEFAULT_AIM_RULE.autoTurn);
check("REQ-8: the default hold is the config constant", DEFAULT_AIM_SETTINGS.mouseHoldSec === MOUSE_AIM_HOLD_SEC);

// REQ-5: each device holds its own values.
{
  check("REQ-5: kinds follow the device, and a pad follows its model", aimKind("keyboard", null) === "keyboard" && aimKind("touch", null) === "touch" && aimKind("pad0", "Xbox") === aimKind("pad1", "Xbox"));
  const store = memory();
  saveAimSettings(store, "keyboard", { ...DEFAULT_AIM_SETTINGS, mode: "stay" });
  check("REQ-5: another device is unaffected", loadAimSettings(store, "pad.Xbox").mode === "while used" && loadAimSettings(store, "keyboard").mode === "stay");
}

// REQ-6: saved values load back, and a bad or missing store gives the defaults.
{
  const store = memory();
  const saved = { mode: "stay", autoTurn: false, mouseHoldSec: 2 } as const;
  saveAimSettings(store, "keyboard", saved);
  const back = loadAimSettings(store, "keyboard");
  check("REQ-6: a saved value loads back", back.mode === "stay" && !back.autoTurn && back.mouseHoldSec === 2);
  const blocked: LayoutStore = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
  check("REQ-6: a blocked store gives the defaults and never throws", JSON.stringify(loadAimSettings(blocked, "keyboard")) === JSON.stringify(DEFAULT_AIM_SETTINGS) && saveAimSettings(blocked, "keyboard", saved) === false);
  check("REQ-6: a missing store gives the defaults", JSON.stringify(loadAimSettings(null, "touch")) === JSON.stringify(DEFAULT_AIM_SETTINGS));
  store.data.set(aimStoreKey("touch"), "not json");
  check("REQ-6: unreadable text gives the defaults", JSON.stringify(loadAimSettings(store, "touch")) === JSON.stringify(DEFAULT_AIM_SETTINGS));
  const mixed = sanitizeAimSettings({ mode: "sideways", autoTurn: false, mouseHoldSec: 7 });
  check("REQ-6: a bad value falls back alone", mixed.mode === "while used" && mixed.autoTurn === false && mixed.mouseHoldSec === 1);
}

// REQ-7: reset restores every default.
{
  const store = memory();
  saveAimSettings(store, "keyboard", { mode: "stay", autoTurn: false, mouseHoldSec: 3 });
  clearAimSettings(store, "keyboard");
  check("REQ-7: reset restores every default", JSON.stringify(loadAimSettings(store, "keyboard")) === JSON.stringify(DEFAULT_AIM_SETTINGS));
}

// Stepping through the choices wraps.
{
  const d = DEFAULT_AIM_SETTINGS;
  check("stepping mode toggles it", stepAimSetting(d, "mode", 1).mode === "stay" && stepAimSetting(d, "mode", -1).mode === "stay");
  check("stepping auto-turn toggles it", !stepAimSetting(d, "autoTurn", 1).autoTurn);
  check("stepping the hold moves one choice and wraps", stepAimSetting(d, "mouseHoldSec", 1).mouseHoldSec === 1.5 && stepAimSetting({ ...d, mouseHoldSec: 0.5 }, "mouseHoldSec", -1).mouseHoldSec === 3);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
