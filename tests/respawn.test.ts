// Checks for the respawn timer (same-screen-multiplayer-03, REQ-35): a downed whelp counts down and is due once. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { randomRespawnSec, tickRespawn } from "../src/state/respawn";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// A whelp that is up has no timer and is never due.
{
  const t = tickRespawn(null, 1);
  check("an up whelp has no timer", t.timer === null);
  check("an up whelp is never due", !t.due);
}

// A downed whelp counts down each frame and is not due until the timer runs out.
{
  const t1 = tickRespawn(5, 1);
  check("the timer counts down by the frame time", t1.timer === 4, `timer ${t1.timer}`);
  check("the timer is not due while time is left", !t1.due);
}

// It is due on the frame the timer reaches zero, and the timer never goes below zero.
{
  const t = tickRespawn(0.5, 1);
  check("the timer is due when it runs out", t.due);
  check("the timer stops at zero", t.timer === 0, `timer ${t.timer}`);
}

// A random creature respawn delay stays inside its range, at both ends.
{
  check("a random delay of zero gives the minimum", randomRespawnSec(4, 12, 0) === 4);
  check("a random delay just under one gives just under the maximum", randomRespawnSec(4, 12, 0.999) < 12);
  check("a random delay stays inside the range", randomRespawnSec(4, 12, 0.5) === 8);
}

if (failures > 0) {
  console.log(`${failures} respawn check(s) failed`);
  process.exit(1);
}
console.log("All respawn checks passed");
