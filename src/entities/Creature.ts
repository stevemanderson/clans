import Phaser from "phaser";
import { CREATURE_BODY_COLOR, CREATURE_EYE_COLOR, CREATURE_OUTLINE_COLOR, CREATURE_SIZE } from "../config/creature";
import { TILE_SIZE } from "../config/map";
import { CreatureState } from "../state/creature";
import { Vec2 } from "../state/movement";
import { effectColor } from "../state/effects";
import { PALETTE } from "../config/theme";

// Placeholder sprite: a blob with a dark outline and two eyes, teal unless the enemy type sets its own colour
// (Academy and Trials 10: the boss). Swap this drawing (or the colours) to change the art; nothing else depends on it.
const SPRITE_KEY = "creature-placeholder";
const SPRITE_SIZE = CREATURE_SIZE;
const OUTLINE_COLOR = CREATURE_OUTLINE_COLOR;
const BODY_COLOR = CREATURE_BODY_COLOR;
const EYE_COLOR = CREATURE_EYE_COLOR;

// Above the ground and obstacles, below the whelp (10).
const CREATURE_DEPTH = 9;

// HP bar above the creature: a thin bar, drawn only while the creature is alive (PRD 07 feedback).
const BAR_WIDTH = CREATURE_SIZE;
const BAR_HEIGHT = 2;
const BAR_GAP = 3;
const BAR_TRACK_COLOR = 0x101a1c;
const BAR_FILL_COLOR = PALETTE.hp;
const BAR_DEPTH = 9;
const HIT_FLASH_MS = 90;
// The effect glow (Status effects 01, REQ-115): a square of the effect's colour this many pixels wider than the sprite on
// each side, drawn just behind it, so it shows as a coloured rim. A multiply tint on the teal body would turn poison and
// lightning both green, so the colour sits around the sprite instead of over it.
const GLOW_PX = 2;
const GLOW_DEPTH = CREATURE_DEPTH - 0.5;

// The creature's drawn position and hit feedback. The rules live in state/creature.ts; this only shows them.
export class Creature {
  readonly sprite: Phaser.GameObjects.Image;
  // Map-space objects, for the HUD camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly scene: Phaser.Scene;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  private glowColor: number | null = null;
  private barHp = -1;
  private barMaxHp = 1;

  constructor(scene: Phaser.Scene, state: CreatureState) {
    this.scene = scene;
    const key = creatureTextureKey(scene, state.type.color);
    this.sprite = scene.add.image(state.position.x, state.position.y, key).setDepth(CREATURE_DEPTH);
    this.bar = scene.add.graphics().setDepth(BAR_DEPTH);
    this.glow = scene.add.graphics().setDepth(GLOW_DEPTH).setVisible(false);
    this.objects = [this.sprite, this.bar, this.glow];
  }

  // Draws the creature at its state's position, at whole pixels so the sprite stays crisp.
  // A defeated creature is hidden: it is removed from the map (PRD 07). An affected creature glows in its effect's colour,
  // cycling through them by `timeSec` when it has more than one (Status effects 01, REQ-115).
  show(state: CreatureState, timeSec = 0): void {
    const x = Math.round(state.position.x);
    const y = Math.round(state.position.y);
    this.sprite.setPosition(x, y);
    this.sprite.setVisible(!state.defeated);
    this.bar.setVisible(!state.defeated);
    if (!state.defeated) {
      // The bar is positioned with the creature, so it follows every move; only a change in HP redraws it.
      this.bar.setPosition(x - BAR_WIDTH / 2, y - CREATURE_SIZE / 2 - BAR_GAP - BAR_HEIGHT);
      this.drawBar(state.hp, state.type.maxHp);
    }
    const color = state.defeated ? null : effectColor(state.effects ?? {}, timeSec);
    this.glow.setVisible(color !== null);
    if (color !== null) {
      this.glow.setPosition(x, y);
      this.drawGlow(color);
    }
  }

  // Redraws the glow only when its colour changes.
  private drawGlow(color: number): void {
    if (color === this.glowColor) {
      return;
    }
    this.glowColor = color;
    const half = SPRITE_SIZE / 2 + GLOW_PX;
    this.glow.clear();
    this.glow.fillStyle(color, 1);
    this.glow.fillRect(-half, -half, half * 2, half * 2);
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

// A spawn tile as a world-pixel centre: the centre of the tile.
export function creatureSpawnPixels(spawn: { col: number; row: number }): Vec2 {
  return {
    x: spawn.col * TILE_SIZE + TILE_SIZE / 2,
    y: spawn.row * TILE_SIZE + TILE_SIZE / 2,
  };
}

// The texture key for a creature type's colour, made if it is not there yet. A body is drawn with the same texture (Raise Dead 01).
export function creatureTextureKey(scene: Phaser.Scene, color: number | undefined): string {
  return ensureSpriteTexture(scene, color ?? BODY_COLOR);
}

// One texture per body colour, made the first time a creature of that colour appears. Returns its key.
function ensureSpriteTexture(scene: Phaser.Scene, bodyColor: number): string {
  const key = `${SPRITE_KEY}-${bodyColor.toString(16)}`;
  if (scene.textures.exists(key)) {
    return key;
  }

  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const s = SPRITE_SIZE;

  // Outline first, then the body inset by one pixel, then two eyes.
  g.fillStyle(OUTLINE_COLOR, 1);
  g.fillRect(0, 0, s, s);
  g.fillStyle(bodyColor, 1);
  g.fillRect(1, 1, s - 2, s - 2);
  g.fillStyle(EYE_COLOR, 1);
  g.fillRect(3, 4, 2, 2);
  g.fillRect(7, 4, 2, 2);

  g.generateTexture(key, s, s);
  g.destroy();
  return key;
}
