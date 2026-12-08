// Trials from Tiled: the importer's rules on fixture maps, the tileset image, the shipped example, and that the committed
// trials-imported.ts is what maps/ makes. Run with `npm test`.
import { readFileSync } from "node:fs";
import { importMapsDir, OUTPUT } from "../scripts/trials-maps";
import { HAND_TRIALS, TRIALS } from "../src/config/trials";
import { importTiled, renderImportedTrials, TiledFile } from "../src/state/tiled-import";
import { tilesetPng } from "../src/state/tileset";
import { validateTrials } from "../src/state/trials";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The fixture is a good 8 by 6 map; each case changes one thing in a copy of it.
const BASE = readFileSync("tests/fixtures/trial.tmj", "utf8");
const TILESET = readFileSync("maps/clans.tsx", "utf8");
// Tiles 4 and 5 of an embedded tileset: one with no kind, one a bed.
const EMBEDDED = { firstgid: 4, tiles: [{ id: 1, properties: [{ name: "kind", value: "bed" }] }] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Edit = (map: any) => void;

function fixture(edit: Edit = () => {}, file = "maps/fix.tmj"): TiledFile {
  const map = JSON.parse(BASE);
  edit(map);
  return { file, text: JSON.stringify(map) };
}

function run(files: TiledFile[], taken: string[] = []) {
  return importTiled(files, (source) => (source === "clans.tsx" ? TILESET : null), taken);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function setProperty(map: any, name: string, value: unknown): void {
  map.properties = map.properties.filter((p: { name: string }) => p.name !== name);
  if (value !== undefined) map.properties.push({ name, value });
}

// A bad map gives no Trials and a message holding every one of `parts`.
function fails(name: string, edit: Edit, ...parts: string[]): void {
  const { trials, errors } = run([fixture(edit)]);
  const ok = trials.length === 0 && errors.some((e) => e.startsWith("maps/fix.tmj: ") && parts.every((p) => e.includes(p)));
  check(name, ok, ok ? "" : errors.join(" | ") || "no error");
}

const paint = (col: number, row: number, gid: number): Edit => (m) => {
  m.layers[0].data[row * m.width + col] = gid;
};
const marker = (type: string, col: number, row: number, enemy?: string): Edit => (m) => {
  m.layers[1].objects.push({ id: 90, type, point: true, x: col * 16 + 8, y: row * 16 + 8, properties: enemy ? [{ name: "enemy", value: enemy }] : [] });
};

{
  const { trials, errors } = run([fixture()]);
  const t = trials[0];
  check("the fixture imports", errors.length === 0 && trials.length === 1, errors.join(" | "));
  check("REQ-TILED-2: a wall painted at (3,4) is an obstacle there", JSON.stringify(t?.map.obstacles) === '[{"kind":"wall","col":3,"row":4},{"kind":"tree","col":5,"row":4},{"kind":"rock","col":6,"row":4}]', JSON.stringify(t?.map.obstacles));
  check("REQ-TILED-3: the start", JSON.stringify(t?.map.start) === '{"col":1,"row":1}');
  check("REQ-TILED-3: the monsters", JSON.stringify(t?.map.creatureSpawns) === '[{"col":4,"row":1,"type":"blob"}]');
  check("REQ-TILED-3: the boss", JSON.stringify(t?.boss) === '{"col":6,"row":2,"type":"brute"}');
  check("REQ-TILED-4: the id defaults to the file name", t?.id === "fix");
  check("REQ-TILED-4: name, size and goals", t?.name === "Fixture" && t.map.cols === 8 && t.map.rows === 6 && t.goals.join() === "defeat-all-monsters,defeat-the-boss");
  check("REQ-TILED-4: rewards", JSON.stringify(t?.rewardItems) === '[{"item":"whelp-scale","count":5},{"item":"sword","count":1}]');
  check("REQ-TILED-4: no restock properties means no restock", t !== undefined && t.shopRestock === undefined);
  const restocked = run([fixture((m) => { setProperty(m, "restockItems", "sword:2"); setProperty(m, "id", "named"); })]).trials[0];
  check("REQ-TILED-4: restock items alone give 0 gold, and id can be set", restocked?.id === "named" && JSON.stringify(restocked.shopRestock) === '{"gold":0,"items":[{"item":"sword","count":2}]}');
  check("an empty obstacles layer is an open field", run([fixture((m) => m.layers[0].data.fill(0))]).trials[0]?.map.obstacles.length === 0);
  check("a flipped tile is still its kind", run([fixture(paint(3, 4, 0x80000001))]).trials[0]?.map.obstacles[0].kind === "wall");
  const edge = run([fixture((m) => Object.assign(m.layers[1].objects[0], { x: 32, y: 32 }))]).trials[0];
  check("a point on a tile's edge goes right and below", JSON.stringify(edge?.map.start) === '{"col":2,"row":2}');
  const classed = run([fixture((m) => { const o = m.layers[1].objects[0]; o.class = o.type; delete o.type; })]);
  check("an object's class is read as its type", classed.errors.length === 0, classed.errors.join(" | "));
}

fails("REQ-TILED-1: an infinite map", (m) => (m.infinite = true), "Infinite");
fails("REQ-TILED-1: compressed data", (m) => Object.assign(m.layers[0], { data: "eJw=", encoding: "base64", compression: "zlib" }), 'layer "obstacles"', "CSV");
fails("another tile size", (m) => (m.tilewidth = 32), "16x16");
fails("a missing layer", (m) => m.layers.splice(0, 1), 'layer "obstacles"');
fails("a layer of the wrong size", (m) => (m.layers[0].width = 9), 'layer "obstacles"', "size");
fails("a painted layer that is not read", (m) => m.layers.push({ name: "Tile Layer 1", type: "tilelayer", data: [1] }), 'layer "Tile Layer 1"');
fails("a shifted layer", (m) => (m.layers[1].offsetx = 32), 'layer "markers"', "offset");
check("an empty group and image layer are skipped", run([fixture((m) => m.layers.push({ name: "g", type: "group", layers: [] }, { name: "i", type: "imagelayer", image: "" }))]).errors.length === 0);
fails("a missing tileset", (m) => (m.tilesets[0].source = "gone.tsx"), "gone.tsx");
fails("REQ-TILED-2: a tile with no kind", (m) => { m.tilesets.push(EMBEDDED); paint(2, 3, 4)(m); }, 'layer "obstacles", tile 2,3', "kind");
fails("REQ-TILED-2: a bed", (m) => { m.tilesets.push(EMBEDDED); paint(2, 3, 5)(m); }, "tile 2,3", '"bed"');
fails("REQ-TILED-3: an unknown object type", marker("trap", 2, 2), 'layer "markers", tile 2,2', '"trap"');
fails("REQ-TILED-3: a second boss", marker("boss", 2, 2, "brute"), "tile 2,2", "second boss");
fails("a second start", marker("start", 2, 2), "tile 2,2", "second start");
fails("no start", (m) => m.layers[1].objects.shift(), 'layer "markers"', "no start");
fails("an object outside the map", marker("monster", 8, 1, "blob"), "tile 8,1", "outside");
fails("an object that is not a point", (m) => delete m.layers[1].objects[0].point, "not a point");
fails("a monster with no enemy", marker("monster", 2, 2), "tile 2,2", '"enemy"');
fails("REQ-TILED-4: an unknown goal", (m) => setProperty(m, "goals", "survive"), '"survive"');
fails("a missing name", (m) => setProperty(m, "name", undefined), '"name"');
fails("a missing order", (m) => setProperty(m, "order", undefined), '"order"');
{
  const paid = run([fixture((m) => setProperty(m, "skillPoints", "defeat-the-boss: 3, defeat-all-monsters:0"))]).trials[0];
  check("REQ-TREE-1: skill points are read from the map", JSON.stringify(paid?.skillPoints) === '{"defeat-the-boss":3,"defeat-all-monsters":0}', JSON.stringify(paid?.skillPoints));
  check("REQ-TREE-1: and written to the imported file", paid !== undefined && renderImportedTrials([paid]).includes('skillPoints: {"defeat-the-boss":3'));
}
fails("REQ-TREE-1: negative skill points", (m) => setProperty(m, "skillPoints", "defeat-the-boss:-1"), '"skillPoints"');
fails("REQ-TREE-1: skill points for no goal", (m) => setProperty(m, "skillPoints", "win:1"), '"skillPoints"');
fails("REQ-TREE-1: skill points with no amount", (m) => setProperty(m, "skillPoints", "defeat-the-boss"), '"skillPoints"');
fails("a negative restock", (m) => setProperty(m, "restockGold", -1), '"restockGold"');
fails("a reward with no count", (m) => setProperty(m, "rewards", "sword"), "item:count");
fails("REQ-TILED-6: a spawn on a wall", marker("monster", 3, 4, "blob"), 'layer "markers", tile 3,4');
fails("REQ-TILED-6: a wall on the start", paint(1, 1, 1), 'layer "obstacles", tile 1,1', "start");
fails("REQ-TILED-6: an unreachable pocket", (m) => { paint(1, 4, 1)(m); paint(0, 3, 1)(m); paint(1, 5, 1)(m); paint(0, 4, 0)(m); }, 'layer "obstacles", tile 0,4', "reached");
fails("REQ-TILED-6: an unknown enemy", marker("monster", 2, 2, "dragon"), 'layer "markers", tile 2,2', '"dragon"');
fails("REQ-TILED-6: an unknown reward item", (m) => setProperty(m, "rewards", "gem:1"), '"gem"');
fails("two creatures on one tile", marker("monster", 4, 1, "blob"), "tile 4,1", "share");
fails("defeat-the-boss with no boss", (m) => m.layers[1].objects.pop(), "boss");

{
  const two = run([fixture((m) => (m.infinite = true), "maps/a.tmj"), fixture(marker("trap", 2, 2), "maps/b.tmj"), fixture()]);
  check("REQ-TILED-5: two bad maps give both errors, and no Trials", two.trials.length === 0 && two.errors.some((e) => e.startsWith("maps/a.tmj")) && two.errors.some((e) => e.startsWith("maps/b.tmj")), two.errors.join(" | "));
  const several = run([fixture((m) => { marker("trap", 2, 2)(m); marker("monster", 3, 4, "blob")(m); setProperty(m, "rewards", "gem:1"); })]);
  check("REQ-TILED-5: one map's errors are all reported", several.errors.length === 3, several.errors.join(" | "));
  const noStart = run([fixture((m) => { m.layers[1].objects.shift(); m.layers[1].objects.pop(); marker("monster", 2, 2, "dragon")(m); })]);
  check("REQ-TILED-5: no start does not hide an unknown enemy or a missing boss", ["no start", '"dragon"', "needs a boss"].every((p) => noStart.errors.some((e) => e.includes(p))), noStart.errors.join(" | "));
  const sorted = run([fixture((m) => setProperty(m, "order", 2), "maps/c.tmj"), fixture((m) => setProperty(m, "order", 1), "maps/b.tmj"), fixture((m) => setProperty(m, "order", 1), "maps/a.tmj")]);
  check("REQ-TILED-7: sorted by order, then id", sorted.trials.map((t) => t.id).join() === "a,b,c");
  check("an id a written Trial has is refused", run([fixture()], ["fix"]).errors.some((e) => e.includes('"fix"')));
  check("two maps with one id are refused", run([fixture(), fixture(() => {}, "maps/x/fix.tmj")]).errors.some((e) => e.includes("maps/fix.tmj")));
  let threw = false;
  try {
    validateTrials([...TRIALS, TRIALS[0]]);
  } catch {
    threw = true;
  }
  check("REQ-TILED-7: a duplicate id throws at startup", threw);
}

check("REQ-TILED-8: the committed tileset image is what the script makes", Buffer.from(tilesetPng()).equals(readFileSync("maps/clans.png")));

{
  const { trials, errors } = importMapsDir();
  check("every map in maps/ imports", errors.length === 0, errors.join(" | "));
  const example = trials.find((t) => t.id === "example");
  check("REQ-TILED-9: the example has monsters, a boss and a goal", example !== undefined && example.map.creatureSpawns.length > 0 && example.boss !== undefined && example.goals.length > 0);
  check("REQ-TILED-9: the example is last in the list", TRIALS[TRIALS.length - 1].id === "example" && TRIALS.length > HAND_TRIALS.length);
  let valid = true;
  try {
    validateTrials();
  } catch {
    valid = false;
  }
  check("REQ-TILED-9: every Trial passes the startup check", valid);
  check(`REQ-TILED-11: ${OUTPUT} matches maps/ (run npm run trials:import if this fails)`, readFileSync(OUTPUT, "utf8") === renderImportedTrials(trials));
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All Trial import checks passed");
