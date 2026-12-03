import Phaser from "phaser";
import { TILE_SIZE } from "../config/map";
import type { TileCoord } from "../state/obstacles";
import { PALETTE } from "../config/theme";

// Placeholder art: a small gold square with a dark edge. Swap the colour or the shape to change it; nothing else depends on it.
const SIZE_PX = 6;
const FILL_COLOR = 0xffd166;
const EDGE_COLOR = PALETTE.frame;
// Above the ground and the grid, below the whelps (depth 10), so a whelp standing on it is drawn over it.
const LOOT_DEPTH = 5;

// A dropped item on the map (PRD 16, REQ-64). It lies on its tile until the whelp that earned it walks onto it with a free cell.
// Dropped items do not block movement.
export class GroundLoot {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly shape: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, tile: TileCoord) {
    const x = tile.col * TILE_SIZE + TILE_SIZE / 2;
    const y = tile.row * TILE_SIZE + TILE_SIZE / 2;
    this.shape = scene.add.rectangle(x, y, SIZE_PX, SIZE_PX, FILL_COLOR).setStrokeStyle(1, EDGE_COLOR).setDepth(LOOT_DEPTH);
    this.objects = [this.shape];
  }

  destroy(): void {
    this.shape.destroy();
  }
}
