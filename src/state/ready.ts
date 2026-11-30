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
