// Checks for the art previewer (Art previewer PRD): reading a sheet, the size checks, how a tag plays, the subject list and the zoom.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { readFileSync } from "node:fs";
import { checkSheet, sheetInfo } from "../src/state/art-check";
import { parseSheet, Sheet, tagSequence } from "../src/state/art-sheet";
import { isZoom, listSubjects } from "../src/state/art-subjects";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { CLANS } from "../src/config/clans";
import { WHELP_COLORS } from "../src/config/players";
import { STAGES } from "../src/config/stages";
import { drawWhelpPreview, whelpRects } from "../src/entities/WhelpPreview";
import { loadShippedSheets } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

loadShippedSheets();
const example = readFileSync("art/example-sprite.json", "utf8");
const parsed = parseSheet(example);
check("REQ-PREV-9 the example sheet loads", parsed.ok);
const sheet: Sheet = parsed.ok ? parsed.sheet : { frames: [], tags: [] };
check("REQ-PREV-9 the example sheet has its png", readFileSync("art/example-sprite.png").subarray(1, 4).toString() === "PNG");
check("REQ-PREV-8 the example sheet has no warnings", checkSheet(sheet).length === 0, checkSheet(sheet).join("; "));
check("REQ-PREV-8 frame size and count", JSON.stringify(sheetInfo(sheet)) === JSON.stringify({ width: 16, height: 16, frameCount: 8 }));
check("REQ-PREV-7 the tags are idle, walk and attack with the file's durations", sheet.tags.map((t) => t.name).join() === "idle,walk,attack" && sheet.frames[0].duration === 500 && sheet.frames[2].duration === 120);

// Array-style export loads like the hash style.
const arrayStyle = JSON.stringify({
  frames: [
    { filename: "a", frame: { x: 0, y: 0, w: 16, h: 16 }, duration: 80 },
    { filename: "b", frame: { x: 16, y: 0, w: 16, h: 16 }, duration: 90 },
  ],
  meta: { frameTags: [{ name: "idle", from: 0, to: 1, direction: "forward" }, { name: "walk", from: 0, to: 1, direction: "pingpong" }] },
});
const arr = parseSheet(arrayStyle);
check("an array-style export loads", arr.ok && arr.sheet.frames.length === 2 && arr.sheet.frames[1].duration === 90);
check("a file that is not an export is an error, not a throw", !parseSheet("{}").ok && !parseSheet("nope").ok && !parseSheet('{"frames":{"a":{}}}').ok);

// Checks on built-in good and bad sheets.
const frame = (w: number, h: number) => ({ x: 0, y: 0, w, h, duration: 100 });
const tags = [{ name: "idle", from: 0, to: 1, direction: "forward" as const }, { name: "walk", from: 0, to: 1, direction: "forward" as const }];
check("REQ-PREV-8 a good sheet has no warnings", checkSheet({ frames: [frame(16, 16), frame(16, 16)], tags }).length === 0);
check("REQ-PREV-8 a 12 by 12 frame warns", checkSheet({ frames: [frame(12, 12), frame(12, 12)], tags }).some((w) => w.includes("multiple of 8")));
check("REQ-PREV-8 a later frame that is not a multiple of 8 warns", checkSheet({ frames: [frame(16, 16), frame(12, 12)], tags }).some((w) => w.includes("multiple of 8")));
check("REQ-PREV-8 a missing idle warns", checkSheet({ frames: [frame(16, 16)], tags: [tags[1]] }).some((w) => w.includes('"idle"')));
check("REQ-PREV-8 mixed frame sizes warn", checkSheet({ frames: [frame(16, 16), frame(24, 24)], tags }).some((w) => w.includes("differ")));
check("REQ-PREV-8 a missing walk warns", checkSheet({ frames: [frame(16, 16), frame(16, 16)], tags: [tags[0]] }).some((w) => w.includes('"walk"')));
check("REQ-PREV-8 a tag out of range warns", checkSheet({ frames: [frame(16, 16)], tags: [{ name: "idle", from: 0, to: 0, direction: "forward" }, { name: "walk", from: 0, to: 3, direction: "forward" }] }).some((w) => w.includes("frames 0 to 0")));

// How a tag plays.
const four: Sheet = { frames: [0, 1, 2, 3].map(() => frame(8, 8)), tags: [] };
const seq = (direction: "forward" | "reverse" | "pingpong" | "pingpong_reverse", from = 0, to = 3) => tagSequence(four, { name: "t", from, to, direction }).join();
check("REQ-PREV-7 forward, reverse and ping-pong sequences", seq("forward") === "0,1,2,3" && seq("reverse") === "3,2,1,0" && seq("pingpong") === "0,1,2,3,2,1" && seq("pingpong_reverse") === "3,2,1,0,1,2");
check("REQ-PREV-7 a tag past the end plays what it can", seq("forward", 2, 9) === "2,3");

// The subject list.
const subjects = listSubjects([
  { path: "/art/example-sprite.json", json: example, pngUrl: "/art/example-sprite.png" },
  { path: "/art/lonely.json", json: example, pngUrl: null },
  { path: "/art/broken.json", json: "not json", pngUrl: "/art/broken.png" },
]);
const ids = subjects.map((s) => s.id);
check("REQ-PREV-2 the three male stages", STAGES.every((s) => ids.includes(`whelp:${s.id}:male`)));
const females = subjects.filter((s) => s.kind === "whelp" && s.sex === "female");
check("REQ-PREV-2 the female fallbacks are marked", females.length === STAGES.length && females.every((s) => s.kind === "whelp" && s.fallback));
check("REQ-PREV-2 every enemy type", ENEMY_TYPES.every((t) => ids.includes(`monster:${t.id}`)));
check("REQ-PREV-2 the example sheet is listed and loaded", subjects.some((s) => s.kind === "sheet" && s.path === "/art/example-sprite.json" && s.sheet !== undefined && !s.error));
check("REQ-PREV-6 a stages view for each sex", ids.includes("stages:male") && ids.includes("stages:female"));
const bad = subjects.filter((s) => s.kind === "sheet" && s.error);
check("a sheet with no png, and one that is not an export, are listed with an error", bad.length === 2, bad.map((s) => s.kind === "sheet" ? s.error : "").join(" | "));
check("with no sheets the placeholders are still listed", listSubjects().length > 0 && listSubjects().every((s) => s.kind !== "sheet"));

// Zoom.
check("REQ-PREV-4 zoom accepts 1 to 8 only", [1, 4, 8].every(isZoom) && [0, 9, 2.5, NaN, "3"].every((z) => !isZoom(z)));

// The whelp's rectangles: the designer's frame recoloured to the clan's colours and the join colour.
const clan = CLANS[0];
const rects = whelpRects(clan.id, "female", "fledgling", 16, WHELP_COLORS[1]);
check("REQ-PREV-3 the sprite has the join colour and the clan colour, and no colour left from the sheet", rects.some((r) => r.color === WHELP_COLORS[1]) && rects.some((r) => r.color === clan.color) && !rects.some((r) => r.color === 0x00f8fb || r.color === 0xd5c95e));
check("REQ-PREV-3 the female whelp draws the male drawing", JSON.stringify(rects) === JSON.stringify(whelpRects(clan.id, "male", "fledgling", 16, WHELP_COLORS[1])));

// The lobby's preview draws the same rectangles as the previewer: a recording stand-in for Phaser's Graphics.
{
  const calls: { color: number; x: number; y: number; w: number; h: number }[] = [];
  let color = 0;
  const g = { fillStyle(c: number) { color = c; return g; }, fillRect(x: number, y: number, w: number, h: number) { calls.push({ color, x, y, w, h }); return g; } };
  drawWhelpPreview(g as never, 0, 0, 40, { clanId: CLANS[0].id, sex: "male", level: 1, outline: WHELP_COLORS[0] });
  const body = whelpRects(CLANS[0].id, "male", "welp", 18, WHELP_COLORS[0]); // a 40 px box: inner 36, welp 32 of 64, so 18
  // The first two calls are the frame; the rest are the whelp, offset by the box's padding.
  const drawn = calls.slice(2);
  const dx = drawn[0].x - body[0].x;
  const dy = drawn[0].y - body[0].y;
  check("REQ-PREV-3 the lobby preview draws the same rectangles as the previewer", drawn.length === body.length && drawn.every((c, i) => c.color === body[i].color && c.x - dx === body[i].x && c.y - dy === body[i].y && c.w === body[i].w && c.h === body[i].h));
}

process.exit(failures === 0 ? 0 : 1);
