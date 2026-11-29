import Phaser from "phaser";
import { MAP_COLS, MAP_ROWS, TILE_SIZE } from "../config/map";
import { WHELP_LABEL, WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "../config/whelp";
import { createWhelpStats, WhelpStats } from "../state/whelpStats";

// Placeholder sprite: a small orange body with a dark outline and two eyes.
// Swap this drawing (or the colours) to change the art; nothing else depends on it.
const SPRITE_KEY = "whelp-placeholder";
const SPRITE_SIZE = 12;
const OUTLINE_COLOR = 0x1a1020;
const BODY_COLOR = 0xf2a541;
const EYE_COLOR = 0xffffff;

// Draws above the ground and grid (depth 0), so the whelp is never hidden by tiles.
const WHELP_DEPTH = 10;

export class Whelp {
  readonly label: string = WHELP_LABEL;
  readonly stats: WhelpStats = createWhelpStats();
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    if (WHELP_SPAWN_COL < 0 || WHELP_SPAWN_COL >= MAP_COLS || WHELP_SPAWN_ROW < 0 || WHELP_SPAWN_ROW >= MAP_ROWS) {
      throw new Error(
        `Whelp spawn (${WHELP_SPAWN_COL}, ${WHELP_SPAWN_ROW}) is outside the ${MAP_COLS}x${MAP_ROWS} map. Fix config/whelp.ts.`,
      );
    }

    ensureSpriteTexture(scene);

    // Centre of the spawn tile. Whole-pixel positions keep the sprite crisp.
    const x = WHELP_SPAWN_COL * TILE_SIZE + TILE_SIZE / 2;
    const y = WHELP_SPAWN_ROW * TILE_SIZE + TILE_SIZE / 2;
    this.sprite = scene.add.image(x, y, SPRITE_KEY).setDepth(WHELP_DEPTH);
  }
}

function ensureSpriteTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SPRITE_KEY)) {
    return;
  }

  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const s = SPRITE_SIZE;

  // Outline first, then the body inset by one pixel, then two eyes.
  g.fillStyle(OUTLINE_COLOR, 1);
  g.fillRect(0, 0, s, s);
  g.fillStyle(BODY_COLOR, 1);
  g.fillRect(1, 1, s - 2, s - 2);
  g.fillStyle(EYE_COLOR, 1);
  g.fillRect(3, 4, 2, 2);
  g.fillRect(7, 4, 2, 2);

  g.generateTexture(SPRITE_KEY, s, s);
  g.destroy();
}
