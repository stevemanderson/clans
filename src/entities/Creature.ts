import Phaser from "phaser";
import { CREATURE_SIZE, CREATURE_SPAWN_COL, CREATURE_SPAWN_ROW } from "../config/creature";
import { TILE_SIZE } from "../config/map";
import { CreatureState } from "../state/creature";
import { Vec2 } from "../state/movement";

// Placeholder sprite: a teal blob with a dark outline and two eyes.
// Swap this drawing (or the colours) to change the art; nothing else depends on it.
const SPRITE_KEY = "creature-placeholder";
const SPRITE_SIZE = CREATURE_SIZE;
const OUTLINE_COLOR = 0x101a1c;
const BODY_COLOR = 0x3fb8a0;
const EYE_COLOR = 0xffffff;

// Above the ground and obstacles, below the whelp (10).
const CREATURE_DEPTH = 9;

// The creature's drawn position. The rules live in state/creature.ts; this only shows them.
export class Creature {
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, state: CreatureState) {
    ensureSpriteTexture(scene);
    this.sprite = scene.add.image(state.position.x, state.position.y, SPRITE_KEY).setDepth(CREATURE_DEPTH);
  }

  // Draws the creature at its state's position, at whole pixels so the sprite stays crisp.
  show(position: Vec2): void {
    this.sprite.setPosition(Math.round(position.x), Math.round(position.y));
  }
}

// Spawn point as a world-pixel centre: the centre of the spawn tile.
export function creatureSpawnPixels(): Vec2 {
  return {
    x: CREATURE_SPAWN_COL * TILE_SIZE + TILE_SIZE / 2,
    y: CREATURE_SPAWN_ROW * TILE_SIZE + TILE_SIZE / 2,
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
