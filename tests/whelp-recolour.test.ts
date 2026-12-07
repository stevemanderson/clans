// Checks for the whelp's real art (Whelp art 01): the shipped sheets, the recolour and its shades, the check on a sheet, and the rectangles the
// previews are drawn from. Pure state only, so no Phaser is loaded.
import { existsSync, readFileSync } from "node:fs";
import { CLANS } from "../src/config/clans";
import { WHELP_COLORS } from "../src/config/players";
import { SHEET_COLORS, STAGE_DRAW_SIZE_PX, WHELP_SHEET_DIR } from "../src/config/whelp-art";
import { frameRects, recolour, shade } from "../src/state/whelp-recolour";
import { clearWhelpFrames, requiredSheets, sheetProblem, whelpFrame } from "../src/state/whelp-sheets";
import { loadShippedSheets, readPng } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const px = (rgba: ArrayLike<number>, i: number): number => (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
const rgbaOf = (...colors: number[]): number[] => colors.flatMap((c) => [(c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff, 255]);

// REQ-WA-1: the sheets are there, 11 of them, each the right size.
{
  const sheets = requiredSheets();
  check("eleven sheets are required: three stages by four directions, less the Welp's mirrored right", sheets.length === 11, String(sheets.length));
  for (const { stem, size } of sheets) {
    const json = existsSync(`public/${WHELP_SHEET_DIR}/${stem}.json`) ? JSON.parse(readFileSync(`public/${WHELP_SHEET_DIR}/${stem}.json`, "utf8")) : null;
    const png = existsSync(`public/${WHELP_SHEET_DIR}/${stem}.png`) ? readPng(`public/${WHELP_SHEET_DIR}/${stem}.png`) : null;
    check(`${stem}: json and png exist, ${size} px frames`, !!json && !!png && sheetProblem(stem, json, size) === "" && json.frames.length === (stem === "welp-walk-left" ? 8 : 4) && png.width === size * json.frames.length && png.height === size);
    check(`${stem}: the source .aseprite is committed`, existsSync(`art/whelp/${stem}.aseprite`));
  }
}

// REQ-WA-2: a bad sheet is refused, naming the file.
{
  const frame = (size: number, i: number) => ({ frame: { x: i * size, y: 0, w: size, h: size } });
  const good = { frames: [0, 1, 2, 3].map((i) => frame(32, i)) };
  check("a good sheet passes", sheetProblem("welp-walk-down", good, 32) === "");
  check("a 31 px frame is refused, naming the file", /welp-walk-down\.json/.test(sheetProblem("welp-walk-down", { frames: [0, 1, 2, 3].map((i) => frame(31, i)) }, 32)));
  check("a three-frame sheet is refused", sheetProblem("welp-walk-down", { frames: good.frames.slice(0, 3) }, 32) !== "");
  check("a stage's canvas must match: 32 px frames for the 48 px stage are refused", sheetProblem("fledgling-walk-up", good, 48) !== "");
  check("something that is not an Aseprite export is refused", sheetProblem("welp-walk-down", { nope: 1 }, 32) !== "" && sheetProblem("welp-walk-down", null, 32) !== "");
  clearWhelpFrames();
  check("a sheet that is not loaded throws, naming it", (() => { try { whelpFrame("welp", "down", 0); return false; } catch (e) { return /welp-walk-down/.test((e as Error).message); } })());
}

// REQ-WA-4, REQ-WA-5: the shades and the recolour.
{
  check("shade keeps a fraction of each channel", shade(0xc8c8c8, 0.5) === 0x646464);
  check("shade stays in range for black and white", shade(0x000000, 0.68) === 0x000000 && shade(0xffffff, 0.68) === 0xadadad && shade(0xffffff, 1) === 0xffffff);
  const paint = { body: 0x3060c0, marking: 0xe0a030, outline: 0xff00ff };
  const src = rgbaOf(SHEET_COLORS.outline, SHEET_COLORS.body, SHEET_COLORS.bodyShade, SHEET_COLORS.bodyDark, SHEET_COLORS.marking, SHEET_COLORS.markingDark, 0x000000, 0x444444);
  const out = recolour(src, paint);
  check("the cyan outline becomes the join colour", px(out, 0) === paint.outline);
  check("the brightest yellow becomes exactly the clan colour", px(out, 1) === paint.body);
  check("the two darker yellows are darker shades of the clan colour", px(out, 2) === shade(paint.body, 0.81) && px(out, 3) === shade(paint.body, 0.68) && px(out, 2) > px(out, 3) && px(out, 1) > px(out, 2));
  check("the browns become the clan's marking colour and a darker shade", px(out, 4) === paint.marking && px(out, 5) === shade(paint.marking, 0.71));
  check("black and the grey eyes are left as drawn", px(out, 6) === 0x000000 && px(out, 7) === 0x444444);
  check("alpha is kept and a transparent pixel is untouched", (() => {
    const o = recolour([0x00, 0xf8, 0xfb, 128, 0x00, 0xf8, 0xfb, 0], paint);
    return o[3] === 128 && px(o, 0) === paint.outline && o[7] === 0 && px(o, 1) === SHEET_COLORS.outline;
  })());
  check("the input is not changed", (() => { const a = rgbaOf(SHEET_COLORS.body); recolour(a, paint); return px(a, 0) === SHEET_COLORS.body; })());
}

// The shipped art, recoloured for every clan: the body tone is the clan colour and the outline is the join colour, so two clans stay apart.
{
  loadShippedSheets();
  for (const stage of Object.keys(STAGE_DRAW_SIZE_PX)) {
    const frame = whelpFrame(stage, "down", 0);
    check(`${stage}: the down frame is its stage's size`, frame.size === STAGE_DRAW_SIZE_PX[stage] && frame.rgba.length === frame.size * frame.size * 4);
  }
  const frame = whelpFrame("welp", "down", 0);
  const seen = new Set<number>();
  for (const clan of CLANS) {
    const out = recolour(frame.rgba, { body: clan.color, marking: clan.marking, outline: WHELP_COLORS[0] });
    const colours = new Set<number>();
    for (let i = 0; i < out.length / 4; i++) if (out[i * 4 + 3] > 0) colours.add(px(out, i));
    check(`${clan.id}: the sprite has the clan colour and the join colour`, colours.has(clan.color) && colours.has(WHELP_COLORS[0]) && !colours.has(SHEET_COLORS.body) && !colours.has(SHEET_COLORS.outline));
    seen.add(clan.color);
  }
  check("every clan's colour is different", seen.size === CLANS.length);
}

// REQ-WA-9: the rectangles the previews draw.
{
  const all = rgbaOf(0xff0000, 0xff0000, 0x00ff00, 0xff0000);
  const same = frameRects(all, 2, 2);
  check("at its own size every pixel is drawn once, a run of one colour as one rectangle", same.length === 3 && same[0].w === 2 && same[0].color === 0xff0000 && same[1].color === 0x00ff00 && same[2].y === 1);
  const empty = frameRects([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 2, 2);
  check("transparent pixels draw nothing", empty.length === 0);
  const shrunk = frameRects(rgbaOf(0xff0000, 0xff0000, 0xff0000, 0x00ff00), 2, 1);
  check("a shrink takes the commonest colour of the pixels it covers", shrunk.length === 1 && shrunk[0].color === 0xff0000);
  const mostlyEmpty = frameRects([255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 2, 1);
  check("a shrink leaves a target pixel empty when under half of what it covers is drawn", mostlyEmpty.length === 0);
  const grown = frameRects(rgbaOf(0xff0000), 1, 3);
  check("a growth repeats the pixel", grown.length === 3 && grown.every((r) => r.w === 3 && r.color === 0xff0000));
  const real = frameRects(recolour(whelpFrame("fledgling", "down", 0).rgba, { body: 0x3060c0, marking: 0xe0a030, outline: 0xff00ff }), 48, 48);
  check("a real frame at its own size is within its box", real.length > 50 && real.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 48 && r.y + r.h <= 48));
}

console.log(failures === 0 ? "All whelp recolour checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
