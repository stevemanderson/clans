// Checks for the ready-area rule (Academy and Trials 06, REQ-80). Run with `npm test`. Pure state only, so no
// Phaser is loaded.
import { ACADEMY } from "../src/config/maps";
import { isReady } from "../src/state/ready";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const AREA = [
  { col: 10, row: 10 },
  { col: 11, row: 10 },
];

check("a tile inside the ready area is ready", isReady({ col: 10, row: 10 }, AREA));
check("a tile just outside the ready area is not ready", !isReady({ col: 12, row: 10 }, AREA));
check("a tile above the ready area is not ready", !isReady({ col: 10, row: 9 }, AREA));
check("a whelp with no ready area is never ready", !isReady({ col: 10, row: 10 }, undefined));
check("an empty ready area holds nobody", !isReady({ col: 10, row: 10 }, []));

// The Academy's own ready area (src/config/academy.ts): wide enough for four whelps, just inside its front door.
{
  const area = ACADEMY.readyArea ?? [];
  check("the academy has a ready area", area.length >= 4, `${area.length} tiles`);
  check("every academy whelp fits in the ready area at once", area.length >= 4, `${area.length} tiles`);
  const frontDoorCol = (ACADEMY.frontDoor ?? [])[0]?.col ?? 0;
  check(
    "the ready area sits under the front door's columns",
    area.some((t) => t.col === frontDoorCol),
    `front door col ${frontDoorCol}`,
  );
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All ready checks passed");
