// Inventory preview, slice 2 (REQ-PREVIEW-7, 8, 10, 11): the shipped gear sheets match the whelp's, a dressed world frame takes its gear from the same
// direction and walk step, hidden parts drop out per direction, and a mismatched sheet is refused with the item's name. Pure state only.
import { readFileSync } from "node:fs";
import { itemDef, ItemDef } from "../src/config/items";
import { DrawingDef, WHELP_DIRECTIONS } from "../src/config/whelp-art";
import { createInventory } from "../src/state/inventory";
import { dressFrame, gearKey, gearLayers, gearSheetProblem, gearStoreKey, requiredGearSheets, wornWith } from "../src/state/gear";
import { setWhelpFrames, sheetStem, storedFrame, WhelpFrame, isMirrored, mirroredSheetJson, sourceStem, whelpFrameCount } from "../src/state/whelp-sheets";
import { drawingFor } from "../src/state/whelpArt";
import { loadShippedSheets, readPng } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const json = (path: string): any => JSON.parse(readFileSync(path, "utf8"));
loadShippedSheets();

const cap = itemDef("leather-cap");
const capped = gearLayers(wornWith(createInventory().equipped, cap));

// The shipped gear sheets: each matches the whelp's, loads, and sits on the whelp in every frame.
{
  const sheets = requiredGearSheets();
  check("REQ-PREVIEW-8 the example drawing has a sheet for every stage and direction", sheets.length === 12);
  const problems: string[] = [];
  const floating: string[] = [];
  for (const sheet of sheets) {
    const id = drawingFor("male", sheet.stageId).id;
    const whelp = sheetStem(id, sheet.direction);
    const source = json(`public/art/whelp/${sourceStem(id, sheet.direction)}.json`);
    const problem = gearSheetProblem(sheet, json(`public/art/gear/${sheet.stem}.json`), isMirrored(id, sheet.direction) ? mirroredSheetJson(source) : source);
    if (problem) problems.push(problem);
    const png = readPng(`public/art/gear/${sheet.stem}.png`);
    const frames: WhelpFrame[] = [];
    for (let f = 0; f < whelpFrameCount(id, sheet.direction); f++) {
      const rgba = new Uint8ClampedArray(sheet.size * sheet.size * 4);
      for (let y = 0; y < sheet.size; y++) {
        const from = (y * png.width + f * sheet.size) * 4;
        rgba.set(png.rgba.subarray(from, from + sheet.size * 4), y * sheet.size * 4);
      }
      frames.push({ size: sheet.size, rgba });
      const body = storedFrame(whelp, f)!.rgba;
      if (!rgba.some((_, i) => i % 4 === 3 && rgba[i] > 0 && body[i] > 0)) floating.push(`${sheet.stem}#${f}`);
    }
    setWhelpFrames(gearStoreKey(sheet.drawingId, sheet.stageId, sheet.direction), frames);
  }
  check("REQ-PREVIEW-7 the shipped gear sheets match the whelp's", problems.length === 0, problems[0]);
  check("REQ-PREVIEW-8 the cap overlaps the whelp in every frame", floating.length === 0, floating.join(" "));
}

// A dressed frame is the whelp with that direction and step of the gear over it.
{
  const bad: string[] = [];
  for (const stage of ["welp", "fledgling", "integrum"]) {
    const drawing = drawingFor("male", stage);
    for (const direction of WHELP_DIRECTIONS) {
      for (let f = 0; f < whelpFrameCount(drawing.id, direction); f++) {
        const body = storedFrame(sheetStem(drawing.id, direction), f)!;
        const gear = storedFrame(gearStoreKey("example-cap", stage, direction), f)!;
        const pixels = Uint8ClampedArray.from(body.rgba);
        dressFrame(pixels, body.size, drawing, stage, direction, f, capped);
        const ok = pixels.every((v, i) => v === (gear.rgba[i - (i % 4) + 3] >= 128 ? (i % 4 === 3 ? 255 : gear.rgba[i]) : body.rgba[i]));
        if (!ok) bad.push(`${stage} ${direction} ${f}`);
      }
    }
  }
  check("REQ-PREVIEW-8 the gear stays in step through every direction and frame", bad.length === 0, bad.join(", "));
}

// Placeholders, layer order and hidden parts in the world.
{
  const body = storedFrame(sheetStem("welp", "left"), 1)!;
  const dress = (layers: ReturnType<typeof gearLayers>, drawing: DrawingDef, direction: "left" | "up" = "left"): Uint8ClampedArray => {
    const pixels = Uint8ClampedArray.from(body.rgba);
    dressFrame(pixels, body.size, drawing, "welp", direction, 1, layers);
    return pixels;
  };
  const plain: DrawingDef = { id: "welp" };
  check("REQ-PREVIEW-8 nothing worn leaves the frame as it was", dress([], plain).every((v, i) => v === body.rgba[i]));
  const vest = gearLayers({ chest: itemDef("leather-vest") });
  check("REQ-PREVIEW-8 an item with no drawing draws nothing in the world: placeholders are for the inventory page", dress(vest, plain).every((v, i) => v === body.rgba[i]));
  const parted: DrawingDef = { id: "welp", parts: { tail: { left: { x: 0, y: 0, w: 99, h: 32 } } } };
  const hider: ItemDef = { ...cap, overlay: { head: { hides: ["tail"] } } };
  const opaque = (pixels: Uint8ClampedArray): number => pixels.filter((v, i) => i % 4 === 3 && v > 0).length;
  check("REQ-PREVIEW-10 a hidden part is gone in the world", opaque(dress(gearLayers({ head: hider }), parted)) === 0);
  check("REQ-PREVIEW-10 a part with no box for a direction stays", opaque(dress(gearLayers({ head: hider }), parted, "up")) > 0);
  check("REQ-PREVIEW-8 the texture key changes with what is worn", gearKey([]) === "" && gearKey(capped) !== gearKey(vest));
}

// REQ-PREVIEW-7: a sheet that does not match the whelp's is refused, naming the item.
{
  const sheet = requiredGearSheets()[0];
  const whelp = json("public/art/whelp/welp-walk-down.json");
  const own = (): any => json(`public/art/gear/${sheet.stem}.json`);
  const fewer = own();
  fewer.frames.pop();
  const wide = own();
  wide.frames[1].frame.w = 31;
  const tagged = own();
  tagged.meta.frameTags[0].name = "idle";
  for (const [what, bad] of [["frame count", fewer], ["frame size", wide], ["tags", tagged]] as const) {
    const problem = gearSheetProblem(sheet, bad, whelp);
    check(`REQ-PREVIEW-7 a different ${what} is refused with the item's name`, problem.includes("Leather cap"), problem);
  }
}

process.exit(failures === 0 ? 0 : 1);
