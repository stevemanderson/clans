// Checks for map props: the tiles they block, the map checks against them, the draw order, the Tiled import and the exported images.
import { existsSync, readFileSync } from "node:fs";
import { TILE_SIZE } from "../src/config/map";
import type { MapDef } from "../src/config/maps";
import { PROPS } from "../src/config/props";
import { BAR_DEPTH, standingDepth, STANDING_DEPTH, WHELP_AHEAD } from "../src/state/draw-order";
import { validateMap } from "../src/state/maps";
import { createBlockedTiles } from "../src/state/obstacles";
import { mapSolids, propPosition, propTiles } from "../src/state/props";
import { importTiled } from "../src/state/tiled-import";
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

const tree = { kind: "dead-tree", col: 4, row: 6 };
const stump = { kind: "stump", col: 10, row: 3 };
check("REQ-PROP-1 the dead tree blocks 3 tiles by 1", propTiles(tree).map((t) => `${t.col},${t.row}`).join(" ") === "4,6 5,6 6,6");
check("REQ-PROP-1 the stump blocks 4 tiles by 2", propTiles(stump).length === 8 && propTiles(stump).every((t) => t.col >= 10 && t.col <= 13 && t.row >= 3 && t.row <= 4));

const base: MapDef = { name: "yard", cols: 20, rows: 12, obstacles: [], props: [tree, stump], start: { col: 1, row: 1 }, creatureSpawns: [], safe: false };
check("REQ-PROP-2 a map with props passes", errorOf(() => validateMap(base)) === "");
const blocked = createBlockedTiles(mapSolids(base));
check("REQ-PROP-2 prop tiles are blocked and the tiles above the tree's roots are not", blocked.has("5,6") && blocked.has("13,4") && !blocked.has("5,5"));
for (const [what, map] of [
  ["the start", { ...base, start: { col: 5, row: 6 } }],
  ["an obstacle", { ...base, obstacles: [{ kind: "rock" as const, col: 4, row: 6 }] }],
  ["another prop", { ...base, props: [tree, { ...tree, col: 6 }] }],
  ["the map's edge", { ...base, props: [{ ...tree, col: 18 }] }],
  ["a creature", { ...base, creatureSpawns: [{ col: 11, row: 3, type: "blob" }] }],
  ["an unknown kind", { ...base, props: [{ ...tree, kind: "statue" }] }],
] as const) {
  check(`REQ-PROP-2 a prop is refused against ${what}`, errorOf(() => validateMap(map as MapDef)) !== "");
}

// Draw order: a 12 px hitbox just above, just below and beside the tree's blocked row.
const at = propPosition(tree);
const treeDepth = standingDepth(at.baseY);
const whelp = (centreY: number): number => standingDepth(centreY + 6) + WHELP_AHEAD;
check("REQ-PROP-3 a whelp above the roots is drawn behind the tree", whelp(tree.row * TILE_SIZE - 6) < treeDepth);
check("REQ-PROP-3 a whelp below the roots is drawn in front", whelp((tree.row + 1) * TILE_SIZE + 6) > treeDepth);
check("REQ-PROP-3 the drawing is placed so its roots are on the blocked tiles", at.x === tree.col * TILE_SIZE - 23 && at.y === tree.row * TILE_SIZE - 108);
check("REQ-PROP-5 health bars are above everything standing", BAR_DEPTH > standingDepth(1e9) && standingDepth(-5) === STANDING_DEPTH);

// The importer.
const tsx = readFileSync("maps/props.tsx", "utf8");
const map = (objects: object[], type = "objectgroup"): string =>
  JSON.stringify({
    width: 20,
    height: 12,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [{ firstgid: 1, source: "props.tsx" }],
    properties: Object.entries({ name: "Yard", description: "d", goals: "defeat-all-monsters", rewards: "whelp-scale:1", order: 1 }).map(([name, value]) => ({ name, value })),
    layers: [
      { name: "obstacles", type: "tilelayer", width: 20, height: 12, data: new Array(240).fill(0) },
      { name: "props", type, objects },
      { name: "markers", type: "objectgroup", objects: [{ type: "start", point: true, x: 24, y: 24 }, { type: "monster", point: true, x: 300, y: 180, properties: [{ name: "enemy", value: "blob" }] }] },
    ],
  });
const run = (text: string) => importTiled([{ file: "maps/yard.tmj", text }], () => tsx, []);
// The stump is tile 2: bottom left corner at (164, 78), a few pixels off the grid.
const placed = run(map([{ gid: 2, x: 164, y: 78, width: 64, height: 32 }]));
check("REQ-PROP-6 a prop off the grid lands on the nearest tile", JSON.stringify(placed.trials[0]?.map.props) === JSON.stringify([{ kind: "stump", col: 10, row: 3 }]), placed.errors.join(" "));
for (const [what, objects, wanted] of [
  ["a point", [{ point: true, x: 100, y: 100 }], /not a prop/],
  ["an unknown tile", [{ gid: 9, x: 100, y: 100, width: 64, height: 32 }], /unknown prop/],
  ["a flipped prop", [{ gid: 0x80000002, x: 100, y: 100, width: 64, height: 32 }], /flipped/],
  ["a resized prop", [{ gid: 2, x: 100, y: 100, width: 128, height: 64 }], /resized/],
  ["a prop off the map", [{ gid: 2, x: 300, y: 100, width: 64, height: 32 }], /outside the map/],
  ["a prop on the start", [{ gid: 2, x: 0, y: 32, width: 64, height: 32 }], /layer "props".*start/],
] as const) {
  const { errors } = run(map([...objects]));
  check(`REQ-PROP-6 ${what} is an error naming the file`, errors.some((e) => e.startsWith("maps/yard.tmj") && wanted.test(e)), errors.join(" "));
}
// A stump closes the mouth of a pocket in the top right corner.
const pocket = JSON.parse(map([{ gid: 2, x: 256, y: 64, width: 64, height: 32 }]));
pocket.tilesets[1] = { firstgid: 100, tiles: [{ id: 0, properties: [{ name: "kind", value: "wall" }] }] };
for (let row = 0; row < 4; row++) pocket.layers[0].data[row * 20 + 15] = 100;
const walled = run(JSON.stringify(pocket)).errors;
check("REQ-PROP-6 floor walled off by a prop does not blame the obstacle layer", walled.some((e) => /cannot be reached/.test(e) && !/layer/.test(e)), walled.join(" "));
check("REQ-PROP-6 an error on a prop names a row it covers", run(map([{ gid: 2, x: 96, y: 128, width: 128, height: 64 }])).errors.some((e) => /tile 6,7:/.test(e)));
check("REQ-PROP-6 a props layer of the wrong type is an error", run(map([], "tilelayer")).errors.some((e) => /object layer/.test(e)));

// The exported images.
for (const def of PROPS) {
  for (const name of def.shadow ? [def.id, `${def.id}-shadow`] : [def.id]) {
    const png = readPng(`public/art/props/${name}.png`);
    check(`REQ-PROP-8 ${name} is ${def.width}x${def.height}`, png.width === def.width && png.height === def.height);
  }
  check(`REQ-PROP-8 ${def.id} has its source and its Tiled image`, existsSync(`art/props/${def.id}.aseprite`) && existsSync(`maps/prop-${def.id}.png`));
}
const shadow = readPng("public/art/props/dead-tree-shadow.png").rgba;
check("REQ-PROP-4 the shadow is at half opacity", shadow.every((a, i) => i % 4 !== 3 || a === 0 || a === 128) && shadow.some((a, i) => i % 4 === 3 && a === 128));

console.log(failures === 0 ? "All map prop checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
