// Checks for the pause menu tab rules (PRD 10): wrap-around switching, clicks on tabs, row selection and the tab bindings.
// Run with `npm test`. Pure state and config only, so no Phaser is loaded.
import { gamepadButtonIndex, GAMEPAD_BUTTONS, KEYBOARD_BINDINGS } from "../src/config/input";
import { Rect, stepRow, stepTab, tabAt } from "../src/state/menu";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// Switching wraps past both ends (REQ-29).
{
  check("the next tab moves forward by one", stepTab(0, 3, 1) === 1);
  check("the previous tab moves back by one", stepTab(2, 3, -1) === 1);
  check("next past the last tab wraps to the first", stepTab(2, 3, 1) === 0);
  check("previous past the first tab wraps to the last", stepTab(0, 3, -1) === 2);
  check("a single tab stays on itself", stepTab(0, 1, 1) === 0 && stepTab(0, 1, -1) === 0);
  check("no tabs gives index 0", stepTab(0, 0, 1) === 0);
}

// Clicks hit a tab's rectangle, edges included, and miss outside every tab (REQ-29).
{
  const tabs: Rect[] = [
    { x: 10, y: 20, width: 50, height: 16 },
    { x: 70, y: 20, width: 50, height: 16 },
  ];
  check("a click inside the first tab hits it", tabAt(30, 28, tabs) === 0);
  check("a click inside the second tab hits it", tabAt(100, 28, tabs) === 1);
  check("a click on a tab's top-left edge hits it", tabAt(10, 20, tabs) === 0);
  check("a click just past a tab's edge misses", tabAt(61, 28, tabs) === -1);
  check("a click above the tab row misses", tabAt(30, 19, tabs) === -1);
  check("a click with no tabs misses", tabAt(30, 28, []) === -1);
}

// Row selection on a page stops at either end and does not wrap (PRD 10 scope).
{
  check("down moves the row selection on", stepRow(0, 3, 1) === 1);
  check("up moves the row selection back", stepRow(2, 3, -1) === 1);
  check("down at the last row stays on it", stepRow(2, 3, 1) === 2);
  check("up at the first row stays on it", stepRow(0, 3, -1) === 0);
  check("an empty page keeps row 0", stepRow(0, 0, 1) === 0 && stepRow(0, 0, -1) === 0);
}

// Bindings: keyboard Q and R, and the LB and RB buttons on the standard gamepad mapping (REQ-29).
{
  check("Q switches to the previous tab", KEYBOARD_BINDINGS.tabPrev.includes("Q"));
  check("R switches to the next tab", KEYBOARD_BINDINGS.tabNext.includes("R"));
  check("LB (button 4) switches to the previous tab", GAMEPAD_BUTTONS.tabPrev === 4);
  check("RB (button 5) switches to the next tab", GAMEPAD_BUTTONS.tabNext === 5);
}

// Per-pad overrides: the SN30 Pro reports its shoulder buttons as 6 and 7, and other pads keep the standard 4 and 5.
{
  const sn30 = "8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)";
  const other = "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)";
  check("the SN30 Pro reports LB as 6", gamepadButtonIndex(sn30, "tabPrev") === 6);
  check("the SN30 Pro reports RB as 7", gamepadButtonIndex(sn30, "tabNext") === 7);
  check("the SN30 Pro attacks on its right trigger (index 9)", gamepadButtonIndex(sn30, "attack") === 9);
  check("a standard pad keeps LB as 4", gamepadButtonIndex(other, "tabPrev") === 4);
  check("a standard pad keeps RB as 5", gamepadButtonIndex(other, "tabNext") === 5);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All menu tab checks passed");
