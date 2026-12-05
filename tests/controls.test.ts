// Pins the control table (controls-standard): every action's bindings, the SN30 Pro profile, profile matching, the menu's
// presses from a frame, and the generated reference doc. Run with `npm test`. Pure config and state only, so no Phaser is loaded.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderControlsDoc } from "../src/config/controls-doc";
import {
  ActionName,
  CONTROLS,
  GAMEPAD_BUTTONS,
  KEYBOARD_BINDINGS,
  PAD_PROFILES,
  PadProfile,
  gamepadButtonIndex,
  resolvePad,
  validateProfiles,
} from "../src/config/input";
import { menuPresses, newPresses } from "../src/state/menu";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const SN30 = "8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)";
const STANDARD = "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)";
const ACTIONS: ActionName[] = ["up", "down", "left", "right", "attack", "skill", "menu", "confirm", "cancel", "tabPrev", "tabNext"];

// REQ-5: keyboard bindings keep their current values.
{
  const expected: Record<ActionName, string[]> = {
    up: ["UP", "W"],
    down: ["DOWN", "S"],
    left: ["LEFT", "A"],
    right: ["RIGHT", "D"],
    attack: ["SPACE", "J"],
    skill: ["K"],
    menu: ["ESC", "I"],
    confirm: ["ENTER", "E"],
    cancel: ["X", "BACKSPACE"],
    tabPrev: ["Q"],
    tabNext: ["R"],
  };
  for (const action of ACTIONS) {
    check(`the keyboard binds ${action} to ${expected[action].join(", ")}`, JSON.stringify(KEYBOARD_BINDINGS[action]) === JSON.stringify(expected[action]));
  }
}

// REQ-2: every action has a keyboard binding and a standard pad binding. Aim is the mouse pointer on the keyboard device,
// so aim has no keyboard key but does have a mouse binding and a standard pad binding (the right stick).
{
  for (const action of ACTIONS) {
    check(`${action} has a keyboard binding`, KEYBOARD_BINDINGS[action].length > 0);
    check(`${action} has a standard pad binding`, GAMEPAD_BUTTONS[action] !== null);
  }
  const aim = CONTROLS.find((row) => row.id === "aim");
  check("aim has a mouse binding on the keyboard device", aim?.mouse !== null && aim?.mouse !== undefined);
  check("aim has a standard pad binding (the right stick)", aim?.pad.name.startsWith("Right stick") === true);
  check("the table lists each action once", new Set(CONTROLS.map((row) => row.id)).size === CONTROLS.length);
}

// REQ-4: the SN30 Pro keeps its effective bindings.
{
  check("the SN30 Pro attacks on index 9", gamepadButtonIndex(SN30, "attack") === 9);
  check("the SN30 Pro opens the menu on index 11", gamepadButtonIndex(SN30, "menu") === 11);
  check("the SN30 Pro switches to the previous tab on index 6", gamepadButtonIndex(SN30, "tabPrev") === 6);
  check("the SN30 Pro switches to the next tab on index 7", gamepadButtonIndex(SN30, "tabNext") === 7);
  check("the SN30 Pro confirms on the standard index 0", gamepadButtonIndex(SN30, "confirm") === 0);
  check("the SN30 Pro cancels on the standard index 1", gamepadButtonIndex(SN30, "cancel") === 1);
  check("the SN30 Pro moves on the standard D-pad", gamepadButtonIndex(SN30, "up") === 12);
}

// REQ-3: a pad with no profile uses the standard profile, and a new model is a profile row with no logic change.
{
  check("an unknown pad uses the standard attack on index 7", gamepadButtonIndex(STANDARD, "attack") === 7);
  const fake: PadProfile[] = [{ name: "Fake", idContains: "FakePad 3000", buttons: { attack: { index: 3, name: "X" } } }];
  const fakePad = "FakePad 3000 (Vendor: 1234)";
  check("a fake profile row resolves its attack button", resolvePad(fake, fakePad, "attack").index === 3);
  check("a fake profile row leaves its other buttons standard", resolvePad(fake, fakePad, "menu").index === 9);
  check("a fake profile row does not change an unknown pad", resolvePad(fake, STANDARD, "attack").index === 7);
}

// REQ-3 and the edge cases: a profile that can never match fails the check.
{
  let threw = false;
  try {
    validateProfiles([
      { name: "Short", idContains: "SN30", buttons: {} },
      { name: "Long", idContains: "SN30 Pro", buttons: {} },
    ]);
  } catch {
    threw = true;
  }
  check("a profile shadowed by an earlier one is a dead row and fails", threw);
  let shippedOk = true;
  try {
    validateProfiles(PAD_PROFILES);
  } catch {
    shippedOk = false;
  }
  check("the shipped profiles pass validation", shippedOk);
}

// REQ-7 and REQ-6: only the keyboard device's frame carries a mouse click, so a gamepad owner's menu never gets one.
{
  const keyboard = { pressed: new Set<ActionName>(), pointerPressed: { x: 40, y: 12 } };
  const gamepad = { pressed: new Set<ActionName>(["tabNext" as ActionName]), pointerPressed: null };
  check("a click in the keyboard frame reaches the menu", menuPresses(keyboard).click?.x === 40);
  check("a gamepad frame reaches the menu with no click", menuPresses(gamepad).click === null);
  check("a gamepad frame still reaches the menu with its presses", menuPresses(gamepad).tabNext);
  // Chest detail panel REQ-CHEST-6: the hover point comes from the frame, and is null without one.
  check("a hover point in the frame reaches the menu", menuPresses({ ...keyboard, pointerHover: { x: 7, y: 9 } }).hover?.y === 9);
  check("a frame with no hover gives none", menuPresses(keyboard).hover === null && menuPresses(gamepad).hover === null && menuPresses(null).hover === null);
  check("a lost device presses nothing", !menuPresses(null).tabNext && menuPresses(null).click === null);
}

// REQ-8 and REQ-9: the generated doc is current, and generating it twice gives the same text.
{
  const generated = renderControlsDoc();
  check("generating the doc twice gives the same text", generated === renderControlsDoc());
  const onDisk = readFileSync(resolve(process.cwd(), "references/documents/controls.md"), "utf8");
  check("references/documents/controls.md matches the table (run npm run controls:doc if this fails)", onDisk === generated);
}

// A button held across a scene change is not a new press (the confirm that dismisses the results screen must not open
// the chest beside the dorm spawn tile). Any other frame, a held button stays quiet and a new one is a press.
{
  const held = new Set(["confirm"]);
  check("a button held at scene start is not a press", newPresses(held, new Set(), true).size === 0);
  check("the same button, on the next frame, is still held and not a press", newPresses(held, held, false).size === 0);
  check("a button pressed after the first frame is a press", newPresses(held, new Set(), false).has("confirm"));
  check("a button let go and pressed again is a press", newPresses(held, new Set(), false).size === 1);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All control checks passed");
