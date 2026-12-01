// Checks for the chest page's size rules (Academy and Trials 05, REQ-79 edge cases: the page fits a 12 by 12 chest
// and the 6 by 6 bag on a 1280 by 720 window). Run with `npm test`. Pure state only, so no Phaser is loaded.
import { BAG_ROWS, CHEST_ROWS } from "../src/config/items";
import { chestPageFontPx, chestPageHeightEm, chestPageRows, GUTTER_PX } from "../src/state/chestLayout";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The panel, at the font the page picks, fits the screen's height less both gutters.
function fits(width: number, height: number, rows: number): boolean {
  const fontPx = chestPageFontPx(width, height, rows);
  return Math.ceil(fontPx * chestPageHeightEm(rows)) <= height - GUTTER_PX * 2;
}

const rows = chestPageRows(CHEST_ROWS, BAG_ROWS);
check("the default 12 by 12 chest sets the page's rows", rows === 12, `rows ${rows}`);
check("a 4 by 4 chest still leaves room for the 6-row bag", chestPageRows(4, 6) === 6);

// REQ-79 edge cases: the page fits a 12 by 12 chest on a 1280 by 720 window (it ran off the screen before).
for (const [w, h] of [
  [1280, 720],
  [1920, 1080],
  [800, 600],
  [1024, 768],
  [640, 480],
]) {
  check(`a 12-row page fits ${w} by ${h}`, fits(w, h, 12), `font ${chestPageFontPx(w, h, 12)}px`);
}
check("a 6-row page fits 1280 by 720", fits(1280, 720, 6));

// A roomy screen keeps the menus' font size: the fit only ever shrinks it.
check("a 6-row page on 1280 by 720 keeps the menus' font", chestPageFontPx(1280, 720, 6) === 29);
check("a 12-row page on 1280 by 720 shrinks the font", chestPageFontPx(1280, 720, 12) < 29);

// Shop 02: the shop page has a gold line above its 6-row grids and three detail lines below (five text lines in all).
for (const [w, h] of [[1280, 720], [800, 450]]) {
  const font = chestPageFontPx(w, h, 6, 5);
  check(`the shop page fits ${w} by ${h}`, Math.ceil(font * chestPageHeightEm(6, 5)) <= h - GUTTER_PX * 2, `font ${font}px`);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All chest layout checks passed");
