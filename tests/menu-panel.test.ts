// Pins the start and lobby panel (UI theme 01, REQ-10): its size depends on the viewport only, it stays inside it, and a long list
// scrolls with the focus line always in view. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { PAUSE_SHAPE, menuPanel, windowLines } from "../src/state/menuPanel";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const VIEWPORTS: Array<[number, number]> = [[320, 180], [568, 320], [900, 600], [1280, 720], [1920, 1080], [400, 800]];

for (const [w, h] of VIEWPORTS) {
  const p = menuPanel(w, h);
  const inside = p.panel.x >= 0 && p.panel.y >= 0 && p.panel.x + p.panel.width <= w && p.panel.y + p.panel.height <= h;
  check(`panel at ${w}x${h} lies inside the viewport`, inside, JSON.stringify(p.panel));
  const innerOk = p.inner.x >= p.panel.x && p.inner.y >= p.panel.y && p.inner.x + p.inner.width <= p.panel.x + p.panel.width && p.inner.y + p.inner.height <= p.panel.y + p.panel.height;
  check(`inner area at ${w}x${h} lies inside the panel`, innerOk);
  const again = menuPanel(w, h);
  check(`panel at ${w}x${h} is the same every time`, JSON.stringify(again) === JSON.stringify(p));
}
for (const [w, h] of VIEWPORTS) {
  const p = menuPanel(w, h, PAUSE_SHAPE);
  check(`pause menu panel at ${w}x${h} lies inside the viewport and does not depend on a page`, p.panel.x >= 0 && p.panel.y >= 0 && p.panel.x + p.panel.width <= w && p.panel.y + p.panel.height <= h && JSON.stringify(menuPanel(w, h, PAUSE_SHAPE)) === JSON.stringify(p), JSON.stringify(p.panel));
}
check("a bigger viewport gives a panel and text at least as big", menuPanel(1280, 720).fontPx >= menuPanel(568, 320).fontPx && menuPanel(1280, 720).panel.width >= menuPanel(568, 320).panel.width);

// The scroll window, with a measure of one line each and room for `room` lines.
const rows = Array.from({ length: 30 }, (_, i) => `row ${i}`);
const lines = ["TITLE", "", ...rows, "", "hint"];
for (const room of [6, 9, 14, 40]) {
  const fits = (s: string[]): boolean => s.length <= room;
  let always = true;
  let pinned = true;
  let bounded = true;
  for (let cursor = 0; cursor < rows.length; cursor++) {
    const shown = windowLines(lines, { pinHead: 2, pinTail: 2, focus: 2 + cursor, fits });
    always &&= shown.includes(`row ${cursor}`);
    pinned &&= shown[0] === "TITLE" && shown[shown.length - 1] === "hint";
    bounded &&= shown.length <= Math.max(room, 7);
  }
  check(`scroll window (room ${room}): the cursor row is always shown`, always);
  check(`scroll window (room ${room}): the title and hint stay`, pinned);
  check(`scroll window (room ${room}): the window fits the room`, bounded);
}
{
  const all = windowLines(lines, { pinHead: 2, pinTail: 2, focus: 5, fits: () => true });
  check("scroll window: lines that fit are all shown, with no markers", all.length === lines.length && !all.some((l) => l.includes("more")));
  const some = windowLines(lines, { pinHead: 2, pinTail: 2, focus: 15, fits: (s) => s.length <= 10 });
  check("scroll window: a cut list says how many rows are above and below", some.some((l) => /more above/.test(l)) && some.some((l) => /more below/.test(l)));
  const top = windowLines(lines, { pinHead: 2, pinTail: 2, focus: 2, fits: (s) => s.length <= 10 });
  check("scroll window: at the top there is nothing above to say", !top.some((l) => /more above/.test(l)) && top.some((l) => /more below/.test(l)));
  // The same content and focus give the same lines whatever the measure is called with, so a redraw does not flicker.
  const a = windowLines(lines, { pinHead: 2, pinTail: 2, focus: 9, fits: (s) => s.length <= 12 });
  const b = windowLines(lines, { pinHead: 2, pinTail: 2, focus: 9, fits: (s) => s.length <= 12 });
  check("scroll window: deterministic", a.join("|") === b.join("|"));
}

process.exit(failures > 0 ? 1 : 0);
