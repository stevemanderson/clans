// Checks for kill credit within one frame (same-screen-multiplayer-03, REQ-32): the first hitter in frame order gets the credit. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { firstHitPerCreature } from "../src/state/credit";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// No hits, no credit.
{
  check("no hits give no credit", firstHitPerCreature<string>([]).size === 0);
}

// Two whelps hit the same creature in one frame: the first in frame order is credited.
{
  const credit = firstHitPerCreature([
    { creature: 0, by: "A" },
    { creature: 0, by: "B" },
  ]);
  check("the first hitter in frame order gets the credit", credit.get(0) === "A", String(credit.get(0)));
}

// Two creatures hit in one frame each credit their own first hitter.
{
  const credit = firstHitPerCreature([
    { creature: 0, by: "A" },
    { creature: 1, by: "B" },
    { creature: 0, by: "B" },
    { creature: 1, by: "A" },
  ]);
  check("creature 0 credits its first hitter", credit.get(0) === "A", String(credit.get(0)));
  check("creature 1 credits its first hitter", credit.get(1) === "B", String(credit.get(1)));
}

if (failures > 0) {
  console.log(`${failures} credit check(s) failed`);
  process.exit(1);
}
console.log("All credit checks passed");
