// Checks for the Bestiary grid (Bestiary grid PRD): the portraits, the layout, the cursor over the grid, one type's rows, and the seen count.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { CREATURE_BODY_COLOR, CREATURE_SIZE } from "../src/config/creature";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { bestiaryEntryRows, bestiaryRows, seenCount, UNSEEN_TEXT } from "../src/state/enemy-types";
import { BestiaryLayout, bestiaryGridPoints, bestiaryLayout, CELL_GAP_PX, clipRectY, GRID_COLS, gridRowTop, seenText, STACKED_MAX_COLS } from "../src/state/bestiaryLayout";
import { nearestInDirection } from "../src/state/menu";
import { portraitFor, portraitScale, SILHOUETTE_COLOR } from "../src/state/portrait";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const all = new Set(ENEMY_TYPES.map((t) => t.id));
const none = new Set<string>();
const count = ENEMY_TYPES.length;

// REQ-BEST-2: the portrait is the placeholder sprite at a whole-number scale, or a silhouette of the same shape.
for (const side of [16, 40, 93, 116]) {
  const scale = portraitScale(side, side);
  check(`the scale for a ${side} px cell is a whole number of 1 or more`, Number.isInteger(scale) && scale >= 1, `scale ${scale}`);
  check(`the drawing fits a ${side} px cell once the cell is big enough`, side < CREATURE_SIZE + 4 || CREATURE_SIZE * scale <= side);
}
{
  const cell = { width: 93, height: 93 };
  const brute = ENEMY_TYPES.find((t) => t.id === "brute")!;
  const blob = ENEMY_TYPES.find((t) => t.id === "blob")!;
  const seen = portraitFor(brute, all, cell);
  check("a seen type draws an outline, a body and two eyes", seen.rects.length === 4 && !seen.unseen);
  check("a seen type's body is its own colour", seen.rects[1].color === brute.color);
  check("a type with no colour uses the default body colour", portraitFor(blob, all, cell).rects[1].color === CREATURE_BODY_COLOR);
  const silhouette = portraitFor(brute, none, cell);
  check("an unseen type is one dark silhouette", silhouette.unseen && silhouette.rects.length === 1 && silhouette.rects[0].color === SILHOUETTE_COLOR);
  const outline = seen.rects[0];
  check("the silhouette has the same shape as the seen outline", silhouette.rects[0].x === outline.x && silhouette.rects[0].y === outline.y && silhouette.rects[0].width === outline.width);
  check("every rectangle is inside the cell", seen.rects.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= cell.width && r.y + r.height <= cell.height));
  check("every sprite pixel is the same whole size", seen.rects.every((r) => r.width % seen.scale === 0 && r.height % seen.scale === 0));
}

// REQ-BEST-5: wide screens put the stats beside the grid, narrow ones below it; the grid always fits the width.
function layoutOk(l: BestiaryLayout, width: number): boolean {
  return l.cols * l.rows >= count && l.gridWidth <= width && l.detailWidth > 0;
}
{
  const wide = bestiaryLayout(1100, 29, count);
  check("a roomy page has the stats beside the grid", wide.wide && wide.cols === GRID_COLS && layoutOk(wide, 1100), JSON.stringify(wide));
  const phone = bestiaryLayout(358, 16, count);
  check("a phone page has the stats below the grid", !phone.wide && phone.cols <= STACKED_MAX_COLS && layoutOk(phone, 358), JSON.stringify(phone));
  check("below the grid the stats take the whole width", phone.detailWidth === 358);
  for (const [w, f] of [[1100, 29], [800, 20], [600, 16], [358, 16], [200, 12], [120, 8]]) {
    const l = bestiaryLayout(w, f, count);
    check(`the layout for ${w} wide at ${f} px has a column and fits when it can`, l.cols >= 1 && (w < 120 || layoutOk(l, w)), `${l.cols} columns`);
  }
  check("a table of one type still lays out", bestiaryLayout(1100, 29, 1).cols === 1 && bestiaryLayout(1100, 29, 1).rows === 1);
  check("many types wrap into more rows", bestiaryLayout(1100, 29, 40).rows === 10);
}

// REQ-BEST-3: the cursor moves over the grid as it does in the chest.
{
  const cols = 4;
  const points = bestiaryGridPoints(count, cols);
  check("one cursor point per type", points.length === count);
  check("right from the first cell goes to the second", nearestInDirection(0, points, { x: 1, y: 0 }) === 1);
  check("down from the first cell goes a row down", nearestInDirection(0, points, { x: 0, y: 1 }) === cols);
  check("left and up from the first cell stay put", nearestInDirection(0, points, { x: -1, y: 0 }) === 0 && nearestInDirection(0, points, { x: 0, y: -1 }) === 0);
  check("up from the last cell goes a row up", nearestInDirection(count - 1, points, { x: 0, y: -1 }) === count - 1 - cols);
  check("right from the end of a full row stays on that row", nearestInDirection(cols - 1, points, { x: 1, y: 0 }) === cols - 1);
}

// REQ-BEST-4: one type's rows are its slice of the full list, and an unseen type shows ??? in the same rows.
{
  const joined = ENEMY_TYPES.flatMap((t, i) => (i === 0 ? bestiaryEntryRows(t, all) : [{ kind: "rule" } as const, ...bestiaryEntryRows(t, all)]));
  check("the entries put together are the whole list", JSON.stringify(joined) === JSON.stringify(bestiaryRows(ENEMY_TYPES, all)));
  check("an unseen type has as many rows as a seen one", ENEMY_TYPES.every((t) => bestiaryEntryRows(t, none).length === bestiaryEntryRows(t, all).length));
  check("an unseen type shows ??? for its name and every value", ENEMY_TYPES.every((t) => bestiaryEntryRows(t, none).every((r) => (r.kind === "line" ? r.text === UNSEEN_TEXT : r.kind === "row" ? r.value === UNSEEN_TEXT : true))));
}

// REQ-BEST-7: the count line.
check("none seen reads Seen 0 of N", seenText(seenCount(ENEMY_TYPES, none), count) === `Seen 0 of ${count}`);
check("some seen counts them", seenCount(ENEMY_TYPES, new Set(["blob", "drupal"])) === 2);
check("a seen id that is not in the table is not counted", seenCount(ENEMY_TYPES, new Set(["blob", "no-such-type"])) === 1);
check("all seen reads Seen N of N", seenText(seenCount(ENEMY_TYPES, all), count) === `Seen ${count} of ${count}`);

// REQ-BEST-5: a page taller than the panel scrolls, so what is cut to the view is exact and the cursor's row can be found.
{
  const r = { x: 5, y: 100, width: 40, height: 40, color: 1 };
  check("a rectangle fully inside the view is unchanged", JSON.stringify(clipRectY(r, 0, 500)) === JSON.stringify(r));
  check("a rectangle fully outside the view is dropped", clipRectY(r, 200, 100) === null && clipRectY(r, 0, 100) === null);
  const top = clipRectY(r, 120, 100);
  check("a rectangle cut at the top keeps its lower part", top !== null && top.y === 120 && top.height === 20 && top.x === 5 && top.color === 1);
  const bottom = clipRectY(r, 0, 110);
  check("a rectangle cut at the bottom keeps its upper part", bottom !== null && bottom.y === 100 && bottom.height === 10);
  check("the first grid row is below the count line and its gap", gridRowTop(0, 90, 40, 14) === 54);
  check("each grid row is one cell and a gap lower", gridRowTop(2, 90, 40, 14) === 54 + 2 * (90 + CELL_GAP_PX));
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All Bestiary grid checks passed");
