// Checks for the painted ground: the map check, the Tiled import, the written Trial and the exported tileset.
import { existsSync, readFileSync } from "node:fs";
import { GROUND_TILE_COUNT } from "../src/config/ground";
import type { MapDef } from "../src/config/maps";
import { validateMap } from "../src/state/maps";
import { importTiled, renderImportedTrials } from "../src/state/tiled-import";
import { readPng } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const errorOf = (run: () => void): string => {
  try {
    run();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};

const base: MapDef = { name: "yard", cols: 4, rows: 3, obstacles: [], start: { col: 0, row: 0 }, creatureSpawns: [], safe: false };
const ground = (first: number): number[] => [first, ...new Array(11).fill(0)];
check("REQ-GROUND-2 a map with ground passes", errorOf(() => validateMap({ ...base, ground: ground(GROUND_TILE_COUNT) })) === "");
check("REQ-GROUND-2 a wrong length is refused", errorOf(() => validateMap({ ...base, ground: [1, 2] })) !== "");
check("REQ-GROUND-2 an unknown tile is refused", errorOf(() => validateMap({ ...base, ground: ground(25) })) !== "" && errorOf(() => validateMap({ ...base, ground: ground(-1) })) !== "");

const map = (data: number[] | null, type = "tilelayer"): string =>
  JSON.stringify({
    width: 4,
    height: 3,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [{ firstgid: 1, source: "clans.tsx" }, { firstgid: 10, source: "field.tsx" }],
    properties: Object.entries({ name: "Yard", description: "d", goals: "defeat-all-monsters", rewards: "whelp-scale:1", order: 1 }).map(([name, value]) => ({ name, value })),
    layers: [
      ...(data ? [{ name: "ground", type, width: 4, height: 3, data }] : []),
      { name: "obstacles", type: "tilelayer", width: 4, height: 3, data: new Array(12).fill(0) },
      { name: "markers", type: "objectgroup", objects: [{ type: "start", point: true, x: 8, y: 8 }, { type: "monster", point: true, x: 56, y: 40, properties: [{ name: "enemy", value: "blob" }] }] },
    ],
  });
const run = (text: string) => importTiled([{ file: "maps/yard.tmj", text }], () => readFileSync("maps/clans.tsx", "utf8"), []);

const painted = run(map([10, 33, ...new Array(10).fill(0)]));
check("REQ-GROUND-4 a painted map keeps its tiles, counted from 1", painted.trials[0]?.map.ground?.slice(0, 3).join(",") === "1,24,0", painted.errors.join(" "));
check("REQ-GROUND-4 the written Trial lists the ground a row to a line", renderImportedTrials(painted.trials).includes("      ground: [\n        1, 24, 0, 0,\n"));
for (const [what, text] of [["no ground layer", map(null)], ["an empty ground layer", map(new Array(12).fill(0))]] as const) {
  const result = run(text);
  check(`REQ-GROUND-4 ${what} gives a Trial with no ground`, result.trials.length === 1 && !("ground" in result.trials[0].map), result.errors.join(" "));
}
for (const [what, text, wanted] of [
  ["a tile from another tileset", map([0, 1, ...new Array(10).fill(0)]), /tile 1,0: a tile is not from the field tileset/],
  ["a tile past the set", map([34, ...new Array(11).fill(0)]), /not from the field tileset/],
  ["a flipped tile", map([0x80000000 + 10, ...new Array(11).fill(0)]), /flipped/],
  ["an object layer", map([], "objectgroup"), /tile layer/],
] as const) {
  const { errors } = run(text);
  check(`REQ-GROUND-4 ${what} is an error naming the file`, errors.some((e) => e.startsWith('maps/yard.tmj: layer "ground"') && wanted.test(e)), errors.join(" "));
}
check("REQ-GROUND-4 one wrong stamp over the map is one error", run(map(new Array(12).fill(1))).errors.length === 1);

const png = readPng("public/art/ground/field.png");
check("REQ-GROUND-1 the tileset is 8 by 3 tiles", png.width === 128 && png.height === 48);
check("REQ-GROUND-1 it has its source and Tiled has the same picture", existsSync("art/ground/field.aseprite") && readFileSync("maps/field.png").equals(readFileSync("public/art/ground/field.png")));

console.log(failures === 0 ? "All ground tile checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
