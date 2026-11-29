// Checks for the same-screen join and per-device rules (same-screen-multiplayer-01): the cap, the device ids, where a new whelp appears,
// which whelp a creature goes for, the shared camera's centre, and the mouse aim. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { MAX_WHELPS } from "../src/config/players";
import { mouseAimDir } from "../src/state/aim";
import { cameraCentre, canJoin, canStart, gateSpawnTile, nearestWhelpIndex, padDevice } from "../src/state/players";
import type { GridSize, TileCoord } from "../src/state/obstacles";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// Join cap (REQ-29): a fifth whelp is refused, and the cap is four.
{
  check("the cap is four whelps", MAX_WHELPS === 4, `MAX_WHELPS ${MAX_WHELPS}`);
  check("a join with three whelps in is allowed", canJoin(3));
  check("a join with four whelps in is refused", !canJoin(4));
}

// Lobby start (same-screen-multiplayer-01): the game starts once at least one device has joined.
{
  check("the lobby cannot start with nobody joined", !canStart(0));
  check("the lobby starts with one device joined", canStart(1));
}

// Device ids: a joystick keeps its browser index, so the same joystick maps to the same id (REQ-37).
{
  check("a joystick's id is its browser index", padDevice(2) === "pad:2", padDevice(2));
  check("the same index gives the same id on reconnect", padDevice(0) === padDevice(0));
  check("two joysticks never share an id", padDevice(0) !== padDevice(1));
}

// Gate spawn: a new whelp goes on the nearest open tile no other whelp holds (REQ-28 edge cases).
{
  const row: GridSize = { cols: 3, rows: 1 };
  const gate: TileCoord = { col: 0, row: 0 };
  const free = gateSpawnTile(gate, row, new Set(), []);
  check("with no whelp on it, the gate tile itself is used", free.col === 0 && free.row === 0, JSON.stringify(free));

  const next = gateSpawnTile(gate, row, new Set(), [{ col: 0, row: 0 }]);
  check("a whelp on the gate pushes the next one to the nearest free tile", next.col === 1 && next.row === 0, JSON.stringify(next));

  const around = gateSpawnTile(gate, { cols: 3, rows: 1 }, new Set(["1,0"]), [{ col: 0, row: 0 }]);
  check("an obstacle is skipped as well as a whelp", around.col === 2 && around.row === 0, JSON.stringify(around));

  const full = gateSpawnTile(gate, row, new Set(), [{ col: 0, row: 0 }, { col: 1, row: 0 }, { col: 2, row: 0 }]);
  check("when every open tile holds a whelp, the nearest open tile is shared", full.col === 0 && full.row === 0, JSON.stringify(full));
}

// Creature target: the nearest joined whelp (PRD 06, same-screen-multiplayer-01).
{
  check("a creature goes for the nearer whelp", nearestWhelpIndex({ x: 0, y: 0 }, [{ x: 10, y: 0 }, { x: 0, y: 3 }]) === 1);
  check("with no whelp, no target", nearestWhelpIndex({ x: 0, y: 0 }, []) === -1);
}

// Shared camera (interim, until slice 02): centred on the whelps, clamped to the map edge when the view is smaller than the map.
{
  const map = { width: 100, height: 100 };
  const small = { width: 40, height: 40 };

  const corner = cameraCentre([{ x: 0, y: 0 }], map, small);
  check("a whelp at the map corner keeps the view inside the map", corner.x === 20 && corner.y === 20, JSON.stringify(corner));

  const edge = cameraCentre([{ x: 90, y: 50 }], map, small);
  check("a whelp past the east edge clamps the view to it", edge.x === 80 && edge.y === 50, JSON.stringify(edge));

  const pair = cameraCentre([{ x: 30, y: 30 }, { x: 50, y: 50 }], map, small);
  check("two whelps centre the view on their midpoint", pair.x === 40 && pair.y === 40, JSON.stringify(pair));

  const big = cameraCentre([{ x: 5, y: 5 }], map, { width: 120, height: 120 });
  check("a view larger than the map centres on the map", big.x === 50 && big.y === 50, JSON.stringify(big));

  const none = cameraCentre([], map, small);
  check("with no whelps, the view centres on the map", none.x === 50 && none.y === 50, JSON.stringify(none));
}

// Mouse aim (REQ-40): the direction from the whelp to the pointer, and no aim while the pointer sits on the whelp.
{
  const onWhelp = mouseAimDir({ x: 10, y: 10 }, { x: 10, y: 10 });
  check("a pointer on the whelp gives no aim", onWhelp === null);

  const east = mouseAimDir({ x: 0, y: 0 }, { x: 10, y: 0 });
  check("a pointer to the east aims east", east !== null && Math.abs(east.x - 1) < 1e-9 && Math.abs(east.y) < 1e-9, JSON.stringify(east));
}

console.log(failures === 0 ? "All player checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
