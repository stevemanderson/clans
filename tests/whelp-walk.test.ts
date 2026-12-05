// Checks for the whelp's facing and walk (Whelp art 02): which way a move faces, which frame a distance shows, the texture key, and that the shipped
// sheets really animate in each direction. Pure state only, so no Phaser is loaded.
import { WALK_FRAME_PX } from "../src/config/whelp";
import { WHELP_DIRECTIONS, WHELP_WALK_FRAMES, WhelpDirection } from "../src/config/whelp-art";
import { facingFor, walkFrame, whelpSpriteKey } from "../src/state/whelpWalk";
import { whelpFrame } from "../src/state/whelp-sheets";
import { loadShippedSheets } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// REQ-WB-1: facingFor.
{
  const f = (x: number, y: number, prev: WhelpDirection = "down"): WhelpDirection => facingFor({ x, y }, prev);
  check("moving right faces right, left faces left", f(1, 0) === "right" && f(-1, 0) === "left");
  check("moving down faces down, up faces up (y grows downward)", f(0, 1, "left") === "down" && f(0, -1) === "up");
  check("the larger axis wins on a diagonal", f(0.9, 0.5) === "right" && f(-0.5, -0.9) === "up" && f(-0.8, 0.2) === "left" && f(0.1, 0.4) === "down");
  check("an exact tie keeps the previous facing", f(1, 1, "left") === "left" && f(-1, 1, "up") === "up");
  check("no movement keeps the previous facing", f(0, 0, "right") === "right" && f(0, 0, "up") === "up");
  check("a whelp starts facing down, as the aim does", WHELP_DIRECTIONS[0] === "down");
}

// REQ-WB-2: walkFrame.
{
  check("no distance is the idle frame", walkFrame(0) === 0 && walkFrame(-3) === 0 && walkFrame(NaN) === 0);
  check("frame 0 until a step is walked", walkFrame(WALK_FRAME_PX - 0.01) === 0);
  const frames = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => walkFrame(n * WALK_FRAME_PX + WALK_FRAME_PX / 2));
  check("each step is the next frame, round and round", frames.join(",") === "0,1,2,3,0,1,2,3,0", frames.join(","));
  check("every frame from 0 to 3 is reached", new Set(frames).size === WHELP_WALK_FRAMES);
  check("a step size can be given", walkFrame(10, 5) === 2 && walkFrame(10, 10) === 1);
  check("a far walk stays in range", walkFrame(1e6) >= 0 && walkFrame(1e6) < WHELP_WALK_FRAMES);
}

// REQ-WB-4: the texture key names direction and frame, and the colours.
{
  const c = { body: 1, marking: 2, outline: 3 };
  const keys = new Set<string>();
  for (const d of WHELP_DIRECTIONS) for (let i = 0; i < WHELP_WALK_FRAMES; i++) keys.add(whelpSpriteKey("welp", d, i, c));
  check("each direction and frame has its own key", keys.size === WHELP_DIRECTIONS.length * WHELP_WALK_FRAMES);
  check("the drawing and the colours are in the key", whelpSpriteKey("welp", "down", 0, c) !== whelpSpriteKey("fledgling", "down", 0, c) && whelpSpriteKey("welp", "down", 0, c) !== whelpSpriteKey("welp", "down", 0, { ...c, outline: 4 }));
}

// The shipped sheets: in every stage and direction the walk has frames that differ, so the animation shows, and the idle frame 0 is a real pose.
{
  loadShippedSheets();
  for (const drawing of ["welp", "fledgling", "integrum"]) {
    for (const dir of WHELP_DIRECTIONS) {
      const frames = Array.from({ length: WHELP_WALK_FRAMES }, (_, i) => Array.from(whelpFrame(drawing, dir, i).rgba).join(","));
      check(`${drawing} ${dir}: the four frames are not all the same`, new Set(frames).size > 1, `${new Set(frames).size} different`);
      check(`${drawing} ${dir}: the idle frame has art`, whelpFrame(drawing, dir, 0).rgba.some((v, i) => i % 4 === 3 && v > 0));
    }
  }
}

console.log(failures === 0 ? "All whelp walk checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
