// Ready-area rule (Academy and Trials 06, REQ-80): a whelp is ready while its centre tile sits in the map's
// ready area. Plain state, worked out each frame from the whelps' tiles (tileOf, state/players.ts), no
// Phaser import.
import { MapTile } from "../config/maps";
import { TileCoord } from "./obstacles";

export function isReady(tile: TileCoord, readyArea: readonly MapTile[] | undefined): boolean {
  if (!readyArea) {
    return false;
  }
  return readyArea.some((t) => t.col === tile.col && t.row === tile.row);
}

// The re-enter rule (Academy and Trials 07, REQ-82 edge case): a whelp whose device canceled out of the Trial
// select menu is not ready again just by standing still in the area. It must leave the ready area (stepReady
// sees a false rawReady) and come back before it counts as ready again.
export interface ReadyState {
  mustReenter: boolean;
}

export function createReadyState(): ReadyState {
  return { mustReenter: false };
}

// A device's cancel sets this, overriding readiness until that whelp leaves the area (Academy and Trials 07, REQ-82).
export function markMustReenter(): ReadyState {
  return { mustReenter: true };
}

// One frame's step of the rule: `rawReady` is this frame's isReady() result, ignoring the override. While
// `mustReenter` is set, the whelp reads as not ready, and the flag clears only once it has stepped out
// (rawReady false); from then on, the next time it steps in counts as ready, same as any other whelp.
export function stepReady(state: ReadyState, rawReady: boolean): { ready: boolean; state: ReadyState } {
  if (!state.mustReenter) {
    return { ready: rawReady, state };
  }
  return rawReady ? { ready: false, state } : { ready: false, state: createReadyState() };
}
