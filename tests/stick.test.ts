// Pins the touch controls' pure parts (mobile-touch-controls): the stick maths (REQ-14), detection (REQ-1), the layout check
// and its link to the control table (REQ-12), and the touch column of the table. Pure config and state, so no Phaser or DOM.
import { CONTROLS, STICK_DEAD_ZONE } from "../src/config/input";
import { TOUCH_LAYOUT, TouchControl, touchEnabled, validateTouchLayout } from "../src/config/touch";
import { clampStick, dpadFromAxes, pushedDirections, rescaleDeadZone, stickAimDirection, stickFromDrag } from "../src/state/stick";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const len = (v: { x: number; y: number }): number => Math.hypot(v.x, v.y);
const throws = (fn: () => void): boolean => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

// REQ-14: from a drag offset to a stick vector.
{
  const R = 50;
  const half = stickFromDrag({ x: 25 + 0, y: 0 }, R, STICK_DEAD_ZONE);
  check("a small drag inside the dead zone gives zero", len(stickFromDrag({ x: 5, y: 5 }, R, STICK_DEAD_ZONE)) === 0);
  check("a drag past the radius clamps to length 1", near(len(stickFromDrag({ x: 300, y: 400 }, R, STICK_DEAD_ZONE)), 1));
  check("a drag past the radius keeps its direction", near(clampStick({ x: 300, y: 400 }, R).x / clampStick({ x: 300, y: 400 }, R).y, 0.75));
  check("a half drag moves slower than a full one", len(half) > 0 && len(half) < 1);
  check("the rescale starts at zero at the dead zone edge", near(len(rescaleDeadZone({ x: STICK_DEAD_ZONE, y: 0 }, STICK_DEAD_ZONE)), 0));
  check("the rescale reaches 1 at full deflection", near(len(rescaleDeadZone({ x: 0, y: -1 }, STICK_DEAD_ZONE)), 1));
  check("a zero radius gives zero", len(clampStick({ x: 10, y: 10 }, 0)) === 0);
  check("no drag gives zero", len(clampStick({ x: 0, y: 0 }, R)) === 0);
  const aim = stickAimDirection({ x: 0, y: -0.5 }, STICK_DEAD_ZONE);
  check("an aim stick past the dead zone gives a unit direction", aim !== null && near(len(aim), 1) && aim.y < 0);
  check("an aim stick inside the dead zone gives no aim", stickAimDirection({ x: 0.1, y: 0 }, STICK_DEAD_ZONE) === null);
  const dirs = pushedDirections({ x: 0.3, y: -0.2 });
  check("a push presses up and right", dirs.includes("up") && dirs.includes("right") && dirs.length === 2);
  check("no push presses nothing", pushedDirections({ x: 0, y: 0 }).length === 0);
}

// REQ-1: detection.
{
  check("a coarse primary pointer enables touch", touchEnabled(true, ""));
  check("?touch=1 enables touch on a desktop", touchEnabled(false, "?touch=1"));
  check("a normal desktop has no touch", !touchEnabled(false, ""));
  check("?touch=0 does not enable touch", !touchEnabled(false, "?touch=0"));
}

// REQ-12: the layout is checked at startup, and is tied to the table.
{
  check("the shipped layout passes", !throws(() => validateTouchLayout(TOUCH_LAYOUT)));
  const stick = (role: "move", side: "left" | "right"): TouchControl => ({ kind: "stick", role, side, edge: 0, lift: 0, size: 10 });
  const button = (action: "attack" | "up" | "tabNext", edge: number): TouchControl => ({ kind: "button", action, text: "X", side: "left", edge, lift: edge === 2 ? 5 : 20, size: 5 });
  const sticks: TouchControl[] = [stick("move", "left")];
  check("a button for an action with no touch entry fails", throws(() => validateTouchLayout([...sticks, button("up", 0)], CONTROLS.map((r) => (r.id === "up" ? { ...r, touch: null } : r)))));
  check("an unknown action fails", throws(() => validateTouchLayout([...sticks, { ...button("attack", 0), action: "nope" as never }])));
  check("two buttons for one action fail", throws(() => validateTouchLayout([...sticks, button("attack", 0), button("attack", 10)])));
  check("a missing move stick fails", throws(() => validateTouchLayout([{ ...button("attack", 0), side: "right" }])));
  check("the shipped layout has RENAME for the previous-tab action and DELETE for the next-tab action, both on demand", (() => {
    const rename = TOUCH_LAYOUT.find((c) => c.kind === "button" && c.action === "tabPrev");
    const del = TOUCH_LAYOUT.find((c) => c.kind === "button" && c.action === "tabNext");
    return rename?.kind === "button" && rename.text === "RENAME" && rename.onDemand === true && del?.kind === "button" && del.text === "DELETE" && del.onDemand === true;
  })());
  check("no other button is on demand", TOUCH_LAYOUT.filter((c) => c.kind === "button" && c.onDemand).length === 2);
  check("the shipped layout has no aim stick and one aiming ATTACK", TOUCH_LAYOUT.every((c) => c.kind !== "stick" || c.role === "move") && TOUCH_LAYOUT.filter((c) => c.kind === "button" && c.aims && c.action === "attack").length === 1);
  check("two aiming buttons fail", throws(() => validateTouchLayout([...sticks, { ...button("attack", 10), aims: true }, { ...button("tabNext", 30), aims: true }])));
  check("two move sticks fail", throws(() => validateTouchLayout([...sticks, stick("move", "right")])));
  check("two overlapping controls on a side fail", throws(() => validateTouchLayout([...sticks, button("attack", 2)])));
  check("a zero size fails", throws(() => validateTouchLayout([...sticks, { ...button("attack", 20), size: 0 }])));
}

// REQ-12 and REQ-9: every layout button's action has a touch entry, and tabs are taps.
{
  for (const c of TOUCH_LAYOUT) {
    if (c.kind === "button") {
      check(`the ${c.text} button's action has a touch entry`, CONTROLS.find((r) => r.id === c.action)?.touch !== null);
    }
  }
  check("tab switching is a tap in the menu, and the only tab buttons are the on-demand list buttons", CONTROLS.find((r) => r.id === "tabNext")?.touch?.startsWith("Tap a tab") === true && TOUCH_LAYOUT.filter((c) => c.kind === "button" && (c.action === "tabNext" || c.action === "tabPrev")).every((c) => c.kind === "button" && c.onDemand === true));
  check("the table gives a touch label for every row", CONTROLS.every((r) => r.touch !== null));
}

// A D-pad reported as axes (an 8BitDo in D-input mode) reads like the buttons do.
{
  const hat = (v: number): number[] => [0, 0, 0, 0, 0, 0, 0, 0, 0, v];
  const at = (v: number) => dpadFromAxes(hat(v));
  check("a hat at rest is zero", at(1.2857).x === 0 && at(1.2857).y === 0);
  check("hat -1 is up and 0.1429 is down", at(-1).y === -1 && at(-1).x === 0 && at(0.1429).y === 1);
  check("hat -0.4286 is right and 0.7143 is left", at(-0.4286).x === 1 && at(0.7143).x === -1);
  check("hat 1 is up-left", at(1).x === -1 && at(1).y === -1);
  const pair = [0, 0, 0, 0, 0, 0, 1, -1];
  check("an 8-axis pad's axes 6 and 7 are x and y", dpadFromAxes(pair).x === 1 && dpadFromAxes(pair).y === -1);
  check("a pad with only sticks gives zero", dpadFromAxes([0, 0, 0, 0]).x === 0 && dpadFromAxes([1, 1, 1, 1]).y === 0);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All touch checks passed");
