import Phaser from "phaser";
import { groundImage } from "../art/loadGroundArt";
import { GROUND_COLS, GroundTiles } from "../config/ground";
import { TILE_SIZE } from "../config/map";

const KEY = "ground";
// Above the flat ground and its grid lines (0), which show through unpainted tiles, and below the shadows, obstacles and everything else.
const GROUND_DEPTH = 1;

// A map's painted ground (Ground tiles, REQ-GROUND-3), drawn once into one picture the size of the map. The HUD camera must ignore it.
export function drawGround(scene: Phaser.Scene, tiles: GroundTiles, cols: number, rows: number): Phaser.GameObjects.Image {
  // The texture outlives the scene, and the next map's is different.
  if (scene.textures.exists(KEY)) {
    scene.textures.remove(KEY);
  }
  const canvas = scene.textures.createCanvas(KEY, cols * TILE_SIZE, rows * TILE_SIZE);
  if (!canvas) {
    throw new Error("Could not make the ground texture.");
  }
  const source = groundImage();
  tiles.forEach((tile, i) => {
    if (tile === 0) {
      return;
    }
    const sx = ((tile - 1) % GROUND_COLS) * TILE_SIZE;
    const sy = Math.floor((tile - 1) / GROUND_COLS) * TILE_SIZE;
    canvas.context.drawImage(source, sx, sy, TILE_SIZE, TILE_SIZE, (i % cols) * TILE_SIZE, Math.floor(i / cols) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  });
  canvas.refresh();
  return scene.add.image(0, 0, KEY).setOrigin(0, 0).setDepth(GROUND_DEPTH);
}
