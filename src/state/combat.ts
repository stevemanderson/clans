// Attack, defeat and respawn rules (PRD 07). Pure functions with no Phaser import, so they can be checked without a renderer.
import { ATTACK_COOLDOWN_SEC, ATTACK_RANGE_PX } from "../config/combat";
import { GridSize, TileCoord } from "./obstacles";
import { length, Vec2 } from "./movement";

export interface AttackState {
  // Time until the whelp can swing again. Zero means it can swing now.
  cooldownSec: number;
}

export interface AttackStep {
  attack: AttackState;
  // Damage to apply to the creature this frame. Zero when there is no swing, or the swing missed (out of range).
  damage: number;
  // True on the frame the whelp swings, whether or not it hits. Drives the swing effect only.
  swung: boolean;
}

export function createAttackState(): AttackState {
  return { cooldownSec: 0 };
}

// True when the creature's centre is within attack reach of the whelp's centre (REQ-20). The edge counts as in range.
export function isInAttackRange(whelp: Vec2, creature: Vec2): boolean {
  return length({ x: creature.x - whelp.x, y: creature.y - whelp.y }) <= ATTACK_RANGE_PX;
}

// Index of the nearest creature still alive, or -1 when none is. The attack hits this one, so with several creatures
// a swing goes to the closest, and it is in reach only if that one is in range (the closest is in reach whenever any is).
export function nearestLiving(whelp: Vec2, creatures: ReadonlyArray<{ position: Vec2; defeated: boolean }>): number {
  let best = -1;
  let bestDist = Infinity;
  creatures.forEach((c, i) => {
    if (c.defeated) {
      return;
    }
    const dist = length({ x: c.position.x - whelp.x, y: c.position.y - whelp.y });
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

// Advances the attack one frame (REQ-20). A swing happens while the attack button is held and the cooldown has run out.
// Holding the button swings again each time the cooldown ends. A press during the cooldown is ignored, not queued:
// it is only the held button that swings once the cooldown ends. A swing starts the cooldown even when it misses.
// `attackDamage` is the whelp's Attack stat: the damage of one hit (PRD 11, REQ-35).
export function stepAttack(a: AttackState, dtSec: number, held: boolean, targetInRange: boolean, attackDamage: number): AttackStep {
  const cooldownSec = Math.max(0, a.cooldownSec - dtSec);
  if (!held || cooldownSec > 0) {
    return { attack: { cooldownSec }, damage: 0, swung: false };
  }
  return {
    attack: { cooldownSec: ATTACK_COOLDOWN_SEC },
    damage: targetInRange ? attackDamage : 0,
    swung: true,
  };
}

export type FrameOutcome = "none" | "whelp-defeated" | "creature-defeated";

// Decides what a frame's damage means, once both sides have taken it (REQ-21, REQ-22).
// If the whelp and the creature both reach 0 HP in the same frame, the whelp counts as defeated and the creature does not,
// so the outcome is deterministic (PRD 07 edge cases).
export function frameOutcome(whelpHp: number, creatureHp: number): FrameOutcome {
  if (whelpHp <= 0) {
    return "whelp-defeated";
  }
  if (creatureHp <= 0) {
    return "creature-defeated";
  }
  return "none";
}

// The open tile nearest to `from`, by steps across the grid (REQ-22). Respawn uses it so the whelp never lands on an obstacle.
// If `from` is itself open, it is returned. Ties in the same distance take the first in row order, so the answer is stable.
export function nearestOpenTile(from: TileCoord, grid: GridSize, blocked: ReadonlySet<string>): TileCoord {
  if (from.col < 0 || from.col >= grid.cols || from.row < 0 || from.row >= grid.rows) {
    throw new Error(`Gate tile (${from.col}, ${from.row}) is outside the ${grid.cols}x${grid.rows} map. Fix config/map.ts.`);
  }

  const maxRing = grid.cols + grid.rows;
  for (let ring = 0; ring <= maxRing; ring++) {
    for (let dRow = -ring; dRow <= ring; dRow++) {
      const dCol = ring - Math.abs(dRow);
      const offsets = dCol === 0 ? [0] : [-dCol, dCol];
      for (const dc of offsets) {
        const col = from.col + dc;
        const row = from.row + dRow;
        const inside = col >= 0 && col < grid.cols && row >= 0 && row < grid.rows;
        if (inside && !blocked.has(`${col},${row}`)) {
          return { col, row };
        }
      }
    }
  }
  throw new Error("No open tile on the map to respawn on. Check config/training-ground.ts.");
}
