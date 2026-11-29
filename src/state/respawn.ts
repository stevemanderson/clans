// Respawn timer for one whelp (same-screen-multiplayer-03, REQ-35). Pure functions with no Phaser import, so they can be checked without a renderer.

// Seconds left until the whelp respawns, or null while the whelp is up.
export type RespawnTimer = number | null;

export interface RespawnTick {
  timer: RespawnTimer;
  // True on the frame the timer runs out, so the caller puts the whelp back on the map once.
  due: boolean;
}

// A random respawn delay between `minSec` and `maxSec`. `random` is a number in [0, 1), passed in so the rule stays testable.
export function randomRespawnSec(minSec: number, maxSec: number, random: number): number {
  return minSec + random * (maxSec - minSec);
}

// Counts a downed whelp's timer down by one frame. An up whelp (null) has no timer and is never due.
export function tickRespawn(timer: RespawnTimer, dtSec: number): RespawnTick {
  if (timer === null) {
    return { timer: null, due: false };
  }
  const left = timer - dtSec;
  return { timer: Math.max(0, left), due: left <= 0 };
}
