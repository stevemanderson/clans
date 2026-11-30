// Checks for map definitions (Academy and Trials 02, REQ-95): the training ground definition and the startup
// checks every map shares. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { MapDef, TRAINING_GROUND } from "../src/config/maps";
import { validateMap } from "../src/state/maps";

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

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All map checks passed");
