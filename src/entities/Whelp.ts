import Phaser from "phaser";
import { MAP_BORDER_PX, MAP_COLS, MAP_HEIGHT_PX, MAP_ROWS, MAP_WIDTH_PX, TILE_SIZE } from "../config/map";
import { WHELP_LABEL, WHELP_MOVE_SPEED, WHELP_SIZE, WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "../config/whelp";
import { Blocked, Bounds, nextPosition, Vec2 } from "../state/movement";
import { createWhelpStats, WhelpStats } from "../state/whelpStats";

// Placeholder sprite: a small orange body with a dark outline and two eyes.
// Swap this drawing (or the colours) to change the art; nothing else depends on it.
const SPRITE_KEY = "whelp-placeholder";
const SPRITE_SIZE = WHELP_SIZE;
const OUTLINE_COLOR = 0x1a1020;
const BODY_COLOR = 0xf2a541;
const EYE_COLOR = 0xffffff;

// Draws above the ground and grid (depth 0), so the whelp is never hidden by tiles.
const WHELP_DEPTH = 10;

export class Whelp {
  readonly label: string = WHELP_LABEL;
  readonly stats: WhelpStats = createWhelpStats();
  readonly sprite: Phaser.GameObjects.Image;
  // Centre of the sprite in world pixels. Kept as a float so slow speeds never stall; drawn at whole pixels.
  position: Vec2;

  constructor(scene: Phaser.Scene) {
    if (WHELP_SPAWN_COL < 0 || WHELP_SPAWN_COL >= MAP_COLS || WHELP_SPAWN_ROW < 0 || WHELP_SPAWN_ROW >= MAP_ROWS) {
      throw new Error(
        `Whelp spawn (${WHELP_SPAWN_COL}, ${WHELP_SPAWN_ROW}) is outside the ${MAP_COLS}x${MAP_ROWS} map. Fix config/whelp.ts.`,
      );
    }

    ensureSpriteTexture(scene);

    // Centre of the spawn tile. Whole-pixel positions keep the sprite crisp.
    this.position = {
      x: WHELP_SPAWN_COL * TILE_SIZE + TILE_SIZE / 2,
      y: WHELP_SPAWN_ROW * TILE_SIZE + TILE_SIZE / 2,
    };
    this.sprite = scene.add.image(this.position.x, this.position.y, SPRITE_KEY).setDepth(WHELP_DEPTH);
  }

  // Moves the whelp one frame in the direction given (each axis -1 to 1), stopping at the map boundary
  // and at any position isBlocked reports (obstacles, PRD 05).
  move(dir: Vec2, dtSec: number, isBlocked: Blocked): void {
    this.position = nextPosition(this.position, dir, WHELP_MOVE_SPEED, dtSec, movementBounds(), isBlocked);
    this.sprite.setPosition(Math.round(this.position.x), Math.round(this.position.y));
  }
}

// The sprite's centre can reach this far from each edge: the map border plus half the sprite,
// so the whole sprite stays inside the visible boundary.
function movementBounds(): Bounds {
  const half = WHELP_SIZE / 2;
  return {
    minX: MAP_BORDER_PX + half,
    minY: MAP_BORDER_PX + half,
    maxX: MAP_WIDTH_PX - MAP_BORDER_PX - half,
    maxY: MAP_HEIGHT_PX - MAP_BORDER_PX - half,
  };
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
