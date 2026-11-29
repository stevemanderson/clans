import Phaser from "phaser";
import { CREATURE_MAX_HP, CREATURE_SIZE, CREATURE_SPAWN_COL, CREATURE_SPAWN_ROW } from "../config/creature";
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

// HP bar above the creature: a thin bar, drawn only while the creature is alive (PRD 07 feedback).
const BAR_WIDTH = CREATURE_SIZE;
const BAR_HEIGHT = 2;
const BAR_GAP = 3;
const BAR_TRACK_COLOR = 0x101a1c;
const BAR_FILL_COLOR = 0xd9485f;
const BAR_DEPTH = 9;
const HIT_FLASH_MS = 90;

// The creature's drawn position and hit feedback. The rules live in state/creature.ts; this only shows them.
export class Creature {
  readonly sprite: Phaser.GameObjects.Image;
  // Map-space objects, for the HUD camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly scene: Phaser.Scene;
  private readonly bar: Phaser.GameObjects.Graphics;
  private barHp = -1;
  private barMaxHp = 1;

  constructor(scene: Phaser.Scene, state: CreatureState) {
    this.scene = scene;
    ensureSpriteTexture(scene);
    this.sprite = scene.add.image(state.position.x, state.position.y, SPRITE_KEY).setDepth(CREATURE_DEPTH);
    this.bar = scene.add.graphics().setDepth(BAR_DEPTH);
    this.objects = [this.sprite, this.bar];
  }

  // Draws the creature at its state's position, at whole pixels so the sprite stays crisp.
  // A defeated creature is hidden: it is removed from the map (PRD 07).
  show(state: CreatureState): void {
    const x = Math.round(state.position.x);
    const y = Math.round(state.position.y);
    this.sprite.setPosition(x, y);
    this.sprite.setVisible(!state.defeated);
    this.bar.setVisible(!state.defeated);
    if (!state.defeated) {
      // The bar is positioned with the creature, so it follows every move; only a change in HP redraws it.
      this.bar.setPosition(x - BAR_WIDTH / 2, y - CREATURE_SIZE / 2 - BAR_GAP - BAR_HEIGHT);
      this.drawBar(state.hp, CREATURE_MAX_HP);
    }
  }

  // Brief white flash on a hit, so the player sees the creature take damage.
  flash(): void {
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(HIT_FLASH_MS, () => this.sprite.clearTint());
  }

  // Redraws the bar only when HP changes.
  private drawBar(hp: number, maxHp: number): void {
    if (hp === this.barHp && maxHp === this.barMaxHp) {
      return;
    }
    this.barHp = hp;
    this.barMaxHp = maxHp;
    // Drawn in the bar's own coordinates, from its top-left corner.
    const filled = Math.ceil((BAR_WIDTH * Math.max(0, hp)) / maxHp);
    this.bar.clear();
    this.bar.fillStyle(BAR_TRACK_COLOR, 1);
    this.bar.fillRect(0, 0, BAR_WIDTH, BAR_HEIGHT);
    if (filled > 0) {
      this.bar.fillStyle(BAR_FILL_COLOR, 1);
      this.bar.fillRect(0, 0, filled, BAR_HEIGHT);
    }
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
