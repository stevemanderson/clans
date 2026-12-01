// Fixture adjacency and ownership rules (Academy and Trials 04, REQ-78). Plain functions with no Phaser import,
// so the use action is testable without Phaser. A bed is the first fixture; the chest (slice 05) reuses this.
import { MapTile } from "../config/maps";
import { TileCoord } from "./obstacles";

// One usable fixture: a bed, a chest or the shopkeeper. owner is the dorm it belongs to (REQ-78, REQ-79 edge cases:
// using another player's fixture, or an unowned room's, does nothing). The shopkeeper has no owner (null): any whelp
// can use it (Shop 02, REQ-104).
export interface Fixture {
  kind: "bed" | "chest" | "shop";
  owner: number | null;
  tile: MapTile;
}

// The eight tiles around `tile`, in a fixed order, so a tie between two equally near fixtures resolves the
// same way every time (REQ-78 edge cases, and the startup bed check in state/maps.ts).
export function eightNeighbors(tile: MapTile): MapTile[] {
  const out: MapTile[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dc === 0 && dr === 0) {
        continue;
      }
      out.push({ col: tile.col + dc, row: tile.row + dr });
    }
  }
  return out;
}

// True when `a` sits on any of the eight tiles around `b` (REQ-78: "on any of the eight tiles around it").
export function isAdjacentTile(a: TileCoord, b: MapTile): boolean {
  const dc = Math.abs(a.col - b.col);
  const dr = Math.abs(a.row - b.row);
  return dc <= 1 && dr <= 1 && (dc !== 0 || dr !== 0);
}

// The fixture nearest the whelp's tile, among those it is next to, or null when it is next to none (REQ-78
// edge cases: next to two fixtures at once, the use goes to the nearest; a tie goes to the first in config order).
export function nearestFixture(whelpTile: TileCoord, fixtures: readonly Fixture[]): Fixture | null {
  let best: Fixture | null = null;
  let bestDistSq = Infinity;
  for (const fixture of fixtures) {
    if (!isAdjacentTile(whelpTile, fixture.tile)) {
      continue;
    }
    const dc = whelpTile.col - fixture.tile.col;
    const dr = whelpTile.row - fixture.tile.row;
    const distSq = dc * dc + dr * dr;
    if (distSq < bestDistSq) {
      best = fixture;
      bestDistSq = distSq;
    }
  }
  return best;
}

// True when `owner` (the whelp's join order) may use this fixture: it owns it, or the fixture has no owner.
export function ownsFixture(owner: number, fixture: Fixture): boolean {
  return fixture.owner === null || fixture.owner === owner;
}
