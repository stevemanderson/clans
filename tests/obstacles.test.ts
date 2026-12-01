// Checks for the training ground obstacles (PRD 05): the build-time layout checks and the whelp's collision.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { TRAINING_GROUND_OBSTACLES } from "../src/config/training-ground";
import { MAP_BORDER_PX, TILE_SIZE } from "../src/config/map";
import { TRAINING_GROUND } from "../src/config/trials";
import { WHELP_SIZE } from "../src/config/whelp";
import { boxHitsBlockedTile, createBlockedTiles, validateObstacles } from "../src/state/obstacles";
import { mapSizePx } from "../src/state/maps";
import { nextPosition, Vec2 } from "../src/state/movement";
import { createWhelpStats, moveSpeedPx } from "../src/state/whelpStats";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// Returns the error message thrown by fn, or null if it did not throw.
function errorOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

const grid = { cols: TRAINING_GROUND.cols, rows: TRAINING_GROUND.rows };
const spawn = TRAINING_GROUND.start;
const blockedTiles = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
const half = WHELP_SIZE / 2;
const blocks = (c: Vec2): boolean => boxHitsBlockedTile(c, half, TILE_SIZE, blockedTiles);
const { width: mapWidthPx, height: mapHeightPx } = mapSizePx(TRAINING_GROUND);
const bounds = {
  minX: MAP_BORDER_PX + half,
  minY: MAP_BORDER_PX + half,
  maxX: mapWidthPx - MAP_BORDER_PX - half,
  maxY: mapHeightPx - MAP_BORDER_PX - half,
};
const FRAME_SEC = 1 / 60;

// Simulates `frames` frames of input `dir` from `start`, with the same collision the scene uses.
function walk(start: Vec2, dir: Vec2, frames: number): Vec2 {
  let p = start;
  for (let i = 0; i < frames; i++) {
    p = nextPosition(p, dir, moveSpeedPx(createWhelpStats()), FRAME_SEC, bounds, blocks);
  }
  return p;
}

const spawnPx = { x: spawn.col * TILE_SIZE + TILE_SIZE / 2, y: spawn.row * TILE_SIZE + TILE_SIZE / 2 };

// Layout validation (build-time errors, PRD 05 edge cases)
check("real layout validates", errorOf(() => validateObstacles(TRAINING_GROUND_OBSTACLES, grid, spawn, TRAINING_GROUND.name)) === null);
check(
  "obstacle on the start tile is a build error",
  (errorOf(() => validateObstacles([{ kind: "rock", col: spawn.col, row: spawn.row }], grid, spawn, TRAINING_GROUND.name)) ?? "").includes(
    "start tile",
  ),
);
check(
  "obstacle outside the map is a build error",
  (errorOf(() => validateObstacles([{ kind: "wall", col: grid.cols, row: 0 }], grid, spawn, TRAINING_GROUND.name)) ?? "").includes("outside"),
);
check(
  "two obstacles on one tile is a build error",
  (errorOf(() =>
    validateObstacles(
      [
        { kind: "wall", col: 1, row: 1 },
        { kind: "tree", col: 1, row: 1 },
      ],
      grid,
      spawn,
      TRAINING_GROUND.name,
    ),
  ) ?? "").includes("listed twice"),
);
const walledPocket = [
  { kind: "wall" as const, col: 5, row: 4 },
  { kind: "wall" as const, col: 5, row: 6 },
  { kind: "wall" as const, col: 4, row: 5 },
  { kind: "wall" as const, col: 6, row: 5 },
];
check(
  "walled-off open tile is a build error",
  (errorOf(() => validateObstacles(walledPocket, grid, spawn, TRAINING_GROUND.name)) ?? "").includes("cannot be reached"),
);
check(
  "a build error names the map",
  (errorOf(() => validateObstacles([{ kind: "rock", col: spawn.col, row: spawn.row }], grid, spawn, TRAINING_GROUND.name)) ?? "").startsWith(
    TRAINING_GROUND.name,
  ),
);

// Collision
check(
  "every obstacle blocks the whelp when it is centred on that tile",
  TRAINING_GROUND_OBSTACLES.every((o) => blocks({ x: o.col * TILE_SIZE + 8, y: o.row * TILE_SIZE + 8 })),
);
check(
  "a whelp box touching a wall's edge from outside is not blocked",
  !blocks({ x: 16 * TILE_SIZE - half, y: 10 * TILE_SIZE + 8 }),
);

// Walking (the wall is row 10, cols 16 to 23: its south edge is y = 176)
const wallSouthEdge = 11 * TILE_SIZE;
const northStop = walk(spawnPx, { x: 0, y: -1 }, 600);
check(
  "walking north stops flush at the wall's south edge",
  Math.abs(northStop.y - (wallSouthEdge + half)) <= 1 && northStop.x === spawnPx.x,
  `stopped at y=${northStop.y.toFixed(2)}, expected ${wallSouthEdge + half}`,
);
check("the whelp never ends inside an obstacle", !blocks(northStop));

const slid = walk(northStop, { x: 1, y: -1 }, 60);
check(
  "a diagonal into the wall slides along it",
  slid.x > northStop.x + 5 && Math.abs(slid.y - northStop.y) <= 1 && !blocks(slid),
  `x ${northStop.x.toFixed(1)} to ${slid.x.toFixed(1)}, y ${slid.y.toFixed(2)}`,
);

const eastEnd = walk(northStop, { x: 1, y: 0 }, 600);
const aroundWall = walk(eastEnd, { x: 0, y: -1 }, 600);
check(
  "the whelp can walk around the wall's east end to its north side",
  aroundWall.y < 16 * 10 - half && !blocks(aroundWall),
  `ended at (${aroundWall.x.toFixed(1)}, ${aroundWall.y.toFixed(1)})`,
);

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All obstacle checks passed");
