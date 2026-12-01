// Checks for map definitions (Academy and Trials 02, REQ-95): the training ground definition and the startup
// checks every map shares. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { ACADEMY, MapDef } from "../src/config/maps";
import { TRAINING_GROUND } from "../src/config/trials";
import { allInZone, validateMap } from "../src/state/maps";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The error message thrown by fn, or null if it did not throw.
function errorOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

check("the training ground definition passes its own checks", errorOf(() => validateMap(TRAINING_GROUND)) === null);

// A small map, used only by this test, of a different size than the training ground (edge cases: maps of different sizes).
const SMALL_MAP: MapDef = {
  name: "test map",
  cols: 5,
  rows: 5,
  obstacles: [{ kind: "wall", col: 2, row: 2 }],
  start: { col: 0, row: 0 },
  respawn: { col: 0, row: 0 },
  creatureSpawns: [{ col: 4, row: 4, type: "blob" }],
  safe: false,
};
check(
  "a small map of a different size passes its checks",
  errorOf(() => validateMap(SMALL_MAP)) === null,
  errorOf(() => validateMap(SMALL_MAP)) ?? "",
);

// Bad case: an obstacle off the map.
{
  const bad: MapDef = { ...SMALL_MAP, obstacles: [{ kind: "wall", col: 10, row: 0 }] };
  const message = errorOf(() => validateMap(bad));
  check("an obstacle off the map throws", message !== null);
  check("the error names the map", (message ?? "").includes(SMALL_MAP.name), message ?? "no error");
}

// Bad case: a tile unreachable from the start tile. Walls at (3,4) and (4,3) wall off the corner tile (4,4).
{
  const bad: MapDef = {
    ...SMALL_MAP,
    obstacles: [
      { kind: "wall", col: 3, row: 4 },
      { kind: "wall", col: 4, row: 3 },
    ],
    creatureSpawns: [],
  };
  const message = errorOf(() => validateMap(bad));
  check("an unreachable tile throws", (message ?? "").includes("cannot be reached"));
  check("the error names the map", (message ?? "").includes(SMALL_MAP.name), message ?? "no error");
}

// Bad case: a creature spawn on an obstacle.
{
  const bad: MapDef = { ...SMALL_MAP, creatureSpawns: [{ col: 2, row: 2, type: "blob" }] };
  const message = errorOf(() => validateMap(bad));
  check("a creature spawn on an obstacle throws", (message ?? "").includes("on an obstacle"));
  check("the error names the map", (message ?? "").includes(SMALL_MAP.name), message ?? "no error");
}

// Bad case: a safe map with creature spawns.
{
  const bad: MapDef = { ...SMALL_MAP, safe: true };
  const message = errorOf(() => validateMap(bad));
  check("a safe map with creature spawns throws", (message ?? "").includes("safe map"));
  check("the error names the map", (message ?? "").includes(SMALL_MAP.name), message ?? "no error");
}

// A safe map with no creature spawns passes.
{
  const safe: MapDef = { ...SMALL_MAP, creatureSpawns: [], safe: true };
  check("a safe map with no creatures passes its checks", errorOf(() => validateMap(safe)) === null);
}

// Academy checks (Academy and Trials 03, REQ-74..77, REQ-96).
check("the academy definition passes its own checks", errorOf(() => validateMap(ACADEMY)) === null);
check("the academy is safe", ACADEMY.safe);
check("the academy has four dorm rooms", (ACADEMY.dorms ?? []).length === 4, `${(ACADEMY.dorms ?? []).length}`);
check("each dorm's owner is its join index", (ACADEMY.dorms ?? []).every((d, i) => d.owner === i));
check("the training ground has a temporary exit", (TRAINING_GROUND.doorTiles ?? []).length > 0);

// REQ-75: sealing a dorm's only doorway makes its floor unreachable, and the error names the map.
{
  const dorm3Gap = [
    { col: 3, row: 12 },
    { col: 4, row: 12 },
  ];
  const sealed: MapDef = { ...ACADEMY, obstacles: [...ACADEMY.obstacles, ...dorm3Gap.map((t) => ({ kind: "wall" as const, ...t }))] };
  const message = errorOf(() => validateMap(sealed));
  check("sealing a dorm's doorway throws", message !== null, message ?? "no error");
  check("the error names the academy", (message ?? "").includes(ACADEMY.name), message ?? "no error");
}

// REQ-75: walling over the front door itself throws, distinct from the general reachability check (the general
// check would not catch this, since a walled tile is no longer an "unreachable open tile" to find).
{
  const frontDoorTile = (ACADEMY.frontDoor ?? [])[0];
  const walled: MapDef = { ...ACADEMY, obstacles: [...ACADEMY.obstacles, { kind: "wall" as const, ...frontDoorTile }] };
  const message = errorOf(() => validateMap(walled));
  check("walling over the front door throws", message !== null, message ?? "no error");
  check("the error names the academy", (message ?? "").includes(ACADEMY.name), message ?? "no error");
}

// REQ-78, REQ-79: each Academy dorm's bed and chest are inside its own room, and reachable.
check("every academy dorm has a bed", (ACADEMY.dorms ?? []).every((d) => d.bed));
check("every academy dorm has a chest", (ACADEMY.dorms ?? []).every((d) => d.chest));
check(
  "a dorm's bed and chest are different tiles",
  (ACADEMY.dorms ?? []).every((d) => d.bed.col !== d.chest.col || d.bed.row !== d.chest.row),
);

// REQ-78: a bed outside its own dorm's floor tiles throws.
{
  const bad: MapDef = {
    name: "test map",
    cols: 8,
    rows: 8,
    obstacles: [{ kind: "bed", col: 4, row: 4 }],
    start: { col: 0, row: 0 },
    respawn: { col: 0, row: 0 },
    creatureSpawns: [],
    safe: true,
    dorms: [{ owner: 0, tiles: [{ col: 1, row: 1 }], spawn: { col: 1, row: 1 }, bed: { col: 4, row: 4 }, chest: { col: 1, row: 1 } }],
  };
  const message = errorOf(() => validateMap(bad));
  check("a bed outside its own room throws", message !== null, message ?? "no error");
  check("the error names the map", (message ?? "").includes(bad.name), message ?? "no error");
}

// REQ-78: a bed walled in on all eight sides has nowhere for its owner to stand, and throws.
{
  const bad: MapDef = {
    name: "test map",
    cols: 8,
    rows: 8,
    obstacles: [
      { kind: "bed", col: 4, row: 4 },
      { kind: "wall", col: 3, row: 3 },
      { kind: "wall", col: 4, row: 3 },
      { kind: "wall", col: 5, row: 3 },
      { kind: "wall", col: 3, row: 4 },
      { kind: "wall", col: 5, row: 4 },
      { kind: "wall", col: 3, row: 5 },
      { kind: "wall", col: 4, row: 5 },
      { kind: "wall", col: 5, row: 5 },
    ],
    start: { col: 0, row: 0 },
    respawn: { col: 0, row: 0 },
    creatureSpawns: [],
    safe: true,
    dorms: [{ owner: 0, tiles: [{ col: 4, row: 4 }], spawn: { col: 0, row: 0 }, bed: { col: 4, row: 4 }, chest: { col: 4, row: 4 } }],
  };
  const message = errorOf(() => validateMap(bad));
  check("a bed caged on all eight sides throws", message !== null, message ?? "no error");
  check("the error names the map", (message ?? "").includes(bad.name), message ?? "no error");
}

// REQ-79: a chest outside its own dorm's floor tiles throws, the same check as the bed's.
{
  const bad: MapDef = {
    name: "test map",
    cols: 8,
    rows: 8,
    obstacles: [{ kind: "chest", col: 4, row: 4 }],
    start: { col: 0, row: 0 },
    respawn: { col: 0, row: 0 },
    creatureSpawns: [],
    safe: true,
    dorms: [{ owner: 0, tiles: [{ col: 1, row: 1 }], spawn: { col: 1, row: 1 }, bed: { col: 1, row: 1 }, chest: { col: 4, row: 4 } }],
  };
  const message = errorOf(() => validateMap(bad));
  check("a chest outside its own room throws", (message ?? "").includes("chest"), message ?? "no error");
  check("the error names the map", (message ?? "").includes(bad.name), message ?? "no error");
}

// REQ-79: a chest walled in on all eight sides has nowhere for its owner to stand, and throws.
{
  const bad: MapDef = {
    name: "test map",
    cols: 8,
    rows: 8,
    obstacles: [
      { kind: "chest", col: 4, row: 4 },
      { kind: "wall", col: 3, row: 3 },
      { kind: "wall", col: 4, row: 3 },
      { kind: "wall", col: 5, row: 3 },
      { kind: "wall", col: 3, row: 4 },
      { kind: "wall", col: 5, row: 4 },
      { kind: "wall", col: 3, row: 5 },
      { kind: "wall", col: 4, row: 5 },
      { kind: "wall", col: 5, row: 5 },
    ],
    start: { col: 0, row: 0 },
    respawn: { col: 0, row: 0 },
    creatureSpawns: [],
    safe: true,
    dorms: [
      {
        owner: 0,
        tiles: [{ col: 0, row: 0 }, { col: 4, row: 4 }],
        spawn: { col: 0, row: 0 },
        bed: { col: 0, row: 0 },
        chest: { col: 4, row: 4 },
      },
    ],
  };
  const message = errorOf(() => validateMap(bad));
  check("a chest caged on all eight sides throws", (message ?? "").includes("chest"), message ?? "no error");
  check("the error names the map", (message ?? "").includes(bad.name), message ?? "no error");
}

// REQ-80: the Academy has a ready area, clear of obstacles and inside the map.
check("the academy has a ready area", (ACADEMY.readyArea ?? []).length > 0);

// REQ-80: a ready-area tile walled over throws, distinct from the general reachability check.
{
  const readyTile = (ACADEMY.readyArea ?? [])[0];
  const walled: MapDef = { ...ACADEMY, obstacles: [...ACADEMY.obstacles, { kind: "wall" as const, ...readyTile }] };
  const message = errorOf(() => validateMap(walled));
  check("walling over a ready-area tile throws", message !== null, message ?? "no error");
  check("the error names the academy", (message ?? "").includes(ACADEMY.name), message ?? "no error");
}

// REQ-80: a ready-area tile outside the map throws.
{
  const bad: MapDef = { ...SMALL_MAP, readyArea: [{ col: 99, row: 99 }] };
  const message = errorOf(() => validateMap(bad));
  check("a ready-area tile outside the map throws", message !== null, message ?? "no error");
  check("the error names the map", (message ?? "").includes(SMALL_MAP.name), message ?? "no error");
}

// REQ-96: a door only fires once every joined whelp, with nobody missing, stands on it.
{
  const zone = TRAINING_GROUND.doorTiles!;
  check("everyone on the door tiles is ready to move", allInZone(zone, zone));
  check("one whelp off the door tiles is not ready", !allInZone([zone[0], { col: 0, row: 0 }], zone));
  check("nobody standing anywhere is not ready", !allInZone([], zone));
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All map checks passed");
