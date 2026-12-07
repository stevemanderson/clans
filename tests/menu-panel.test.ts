// Pins the start and lobby panel (UI theme 01, REQ-10): its size depends on the viewport only, it stays inside it, and a long list
// scrolls with the focus line always in view. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { PAUSE_SHAPE, cropFor, menuPanel, rowWindow, scrollFor, windowLines } from "../src/state/menuPanel";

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

// Scrolling a page of text.
{
  check("scroll: content that fits does not scroll", scrollFor(40, 100, 200) === 0);
  check("scroll: the offset stays inside the content", scrollFor(500, 300, 100) === 200 && scrollFor(-5, 300, 100) === 0);
  let followed = true;
  for (let top = 0; top <= 280; top += 20) {
    const s = scrollFor(0, 300, 100, { top, height: 20 });
    followed &&= s <= top && s + 100 >= top + 20;
  }
  check("scroll: the cursor row is always inside the view", followed);
  check("scroll: a cursor row already in view does not move the view", scrollFor(60, 300, 100, { top: 80, height: 20 }) === 60);
  check("scroll: the view moves up to a cursor row above it", scrollFor(120, 300, 100, { top: 30, height: 20 }) === 30);
  const all = cropFor(100, 80, 100, 200);
  check("crop: text wholly in view is kept whole", all?.y === 0 && all.height === 80);
  const cut = cropFor(50, 400, 100, 200);
  check("crop: text above and below the view is cut to it", cut?.y === 50 && cut.height === 200);
  check("crop: text wholly outside the view shows nothing", cropFor(0, 50, 100, 200) === null && cropFor(400, 50, 100, 200) === null);
}

// The Trial select's list: whole rows, with the cursor's always among them.
{
  const heights = [30, 30, 50, 30, 30, 30];
  const all = rowWindow(heights, 10, 500, 0, 5);
  check("rows that fit all show, unscrolled", all.first === 0 && all.end === 6 && all.scroll === 0);
  let scroll = 0;
  let held = true;
  for (const cursor of [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 5, 0]) {
    const w = rowWindow(heights, 10, 120, scroll, cursor);
    const tall = heights.slice(w.first, w.end).reduce((sum, h) => sum + h + 10, -10);
    held = held && cursor >= w.first && cursor < w.end && tall <= 120;
    scroll = w.scroll;
  }
  check("through every move, wrapping too, the cursor's row is whole and in view", held);
  const down = rowWindow(heights, 10, 120, 0, 5);
  check("the last row is reachable", down.end === 6 && down.first > 0);
  check("the list stays put while the cursor moves inside it", rowWindow(heights, 10, 120, down.scroll, 4).first === down.first);
}

process.exit(failures > 0 ? 1 : 0);
