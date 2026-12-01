// Checks for the same-screen join and per-device rules (same-screen-multiplayer-01): the cap, the device ids, where a new whelp appears,
// which whelp a creature goes for, and the mouse aim. The shared camera is checked in camera.test.ts. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { MAX_WHELPS } from "../src/config/players";
import { mouseAimDir } from "../src/state/aim";
import { canJoin, canStart, gateSpawnTile, nearestWhelpIndex, padDevice, whelpColor } from "../src/state/players";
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

// Lobby start (same-screen-multiplayer-01, Clans 01 REQ-125): the game starts once at least one device has joined and
// every joined device has locked a clan.
{
  check("the lobby cannot start with nobody joined", !canStart(0, 0));
  check("the lobby starts with one device joined and locked", canStart(1, 1));
  check("one player still has to lock a clan", !canStart(1, 0));
  check("a second device joined but not locked holds the start", !canStart(2, 1));
  check("two devices both locked can start", canStart(2, 2));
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

// Mouse aim (REQ-40): the direction from the whelp to the pointer, and no aim while the pointer sits on the whelp.
{
  const onWhelp = mouseAimDir({ x: 10, y: 10 }, { x: 10, y: 10 });
  check("a pointer on the whelp gives no aim", onWhelp === null);

  const east = mouseAimDir({ x: 0, y: 0 }, { x: 10, y: 0 });
  check("a pointer to the east aims east", east !== null && Math.abs(east.x - 1) < 1e-9 && Math.abs(east.y) < 1e-9, JSON.stringify(east));
}

// Whelp colour (same-screen-multiplayer-04, REQ-52): by join order, the first is the original orange, and each whelp the cap allows has its own.
{
  check("the first whelp is the original orange", whelpColor(0) === 0xf2a541, whelpColor(0).toString(16));
  const colours = Array.from({ length: MAX_WHELPS }, (_, i) => whelpColor(i));
  check("each whelp up to the cap has a different colour", new Set(colours).size === MAX_WHELPS, colours.map((c) => c.toString(16)).join(","));
  check("the colour follows join order", whelpColor(1) === colours[1] && whelpColor(3) === colours[3]);
}

console.log(failures === 0 ? "All player checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
