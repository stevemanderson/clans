import Phaser from "phaser";
import { CREATURE_BODY_COLOR, CREATURE_EYE_COLOR, CREATURE_OUTLINE_COLOR, CREATURE_SIZE } from "../config/creature";
import { TILE_SIZE } from "../config/map";
import { CreatureState } from "../state/creature";
import { Vec2 } from "../state/movement";
import { effectColor } from "../state/effects";
import type { EnemyArt, EnemyType } from "../config/enemy-types";
import { hitboxOf } from "../state/enemy-types";
import { storedFrame } from "../state/whelp-sheets";
import { MONSTER_WALK_FRAMES } from "../state/monster-sheets";
import { creatureStep, flippedFor, monsterSpriteKey } from "../state/creatureWalk";
import { walkFrame } from "../state/whelpWalk";
import { BAR_DEPTH, GLOW_BEHIND, standingDepth } from "../state/draw-order";
import { PALETTE } from "../config/theme";

// A type with real art (config/enemy-types.ts `art`, Drupal art) is drawn from its sheet: its bottom centre is the bottom centre of the hitbox, it plays
// its four-frame walk by distance walked, and it is flipped to face right (the drawing faces left). Any other type is the placeholder: a blob with a dark
// outline and two eyes, teal unless the enemy type sets its own colour (Academy and Trials 10: the boss).
const SPRITE_KEY = "creature-placeholder";
const SPRITE_SIZE = CREATURE_SIZE;
const OUTLINE_COLOR = CREATURE_OUTLINE_COLOR;
const BODY_COLOR = CREATURE_BODY_COLOR;
const EYE_COLOR = CREATURE_EYE_COLOR;

// HP bar above the creature: a thin bar, drawn only while the creature is alive (PRD 07 feedback).

const BAR_HEIGHT = 2;
const BAR_GAP = 3;
const BAR_TRACK_COLOR = 0x101a1c;
const BAR_FILL_COLOR = PALETTE.hp;
const HIT_FLASH_MS = 90;
// The effect glow (Status effects 01, REQ-115): a square of the effect's colour this many pixels wider than the sprite on
// each side, drawn just behind it, so it shows as a coloured rim. A multiply tint on the teal body would turn poison and
// lightning both green, so the colour sits around the sprite instead of over it.
const GLOW_PX = 2;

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
  // For a type with art: the textures of its frames, where the creature was last drawn, how far it has walked, which frame and flip show now.
  private readonly art: EnemyArt | undefined;
  // The side of the hitbox, which the glow and the health bar match.
  private readonly hitbox: number;
  private readonly frameKeys: string[] = [];
  private lastPosition: { x: number; y: number } | null = null;
  private walked = 0;
  private flipped = false;
  private shownFrame = 0;

  constructor(scene: Phaser.Scene, state: CreatureState) {
    this.scene = scene;
    this.art = state.type.art;
    this.hitbox = hitboxOf(state.type);
    const key = creatureTextureKey(scene, state.type);
    if (this.art) {
      this.frameKeys = monsterTextureKeys(scene, this.art);
    }
    // The art is centred on the creature's position, so the hitbox is at the centre of the drawing.
    this.sprite = scene.add.image(state.position.x, state.position.y, key);
    this.bar = scene.add.graphics().setDepth(BAR_DEPTH);
    this.glow = scene.add.graphics().setVisible(false);
    this.objects = [this.sprite, this.bar, this.glow];
  }

  // Draws the creature at its state's position, at whole pixels so the sprite stays crisp.
  // A defeated creature is hidden: it is removed from the map (PRD 07). An affected creature glows in its effect's colour,
  // cycling through them by `timeSec` when it has more than one (Status effects 01, REQ-115).
  show(state: CreatureState, timeSec = 0): void {
    const x = Math.round(state.position.x);
    const y = Math.round(state.position.y);
    if (this.art) {
      this.stepArt(state);
    }
    this.sprite.setPosition(x, y);
    const depth = standingDepth(state.position.y + this.hitbox / 2);
    this.sprite.setDepth(depth);
    this.glow.setDepth(depth - GLOW_BEHIND);
    this.sprite.setVisible(!state.defeated);
    this.bar.setVisible(!state.defeated);
    if (!state.defeated) {
      // The bar is positioned with the creature, so it follows every move; only a change in HP redraws it.
      // The bar sits above the drawn art, not above the much smaller hitbox.
      const top = y - (this.art ? this.art.size : CREATURE_SIZE) / 2;
      this.bar.setPosition(x - this.hitbox / 2, top - BAR_GAP - BAR_HEIGHT);
      this.drawBar(state.hp, state.type.maxHp);
    }
    const color = state.defeated ? null : effectColor(state.effects ?? {}, timeSec);
    this.glow.setVisible(color !== null);
    if (color !== null) {
      this.glow.setPosition(x, y);
      this.drawGlow(color);
    }
  }

  // A creature with art: the frame by distance walked (idle, frame 0, when it did not move) and the flip by the way it last went sideways (REQ-DR-3, REQ-DR-4).
  private stepArt(state: CreatureState): void {
    const art = this.art!;
    if (state.defeated) {
      this.lastPosition = null;
      return;
    }
    const step = creatureStep(this.lastPosition, state.position);
    this.lastPosition = { x: state.position.x, y: state.position.y };
    if (step) {
      this.walked += Math.hypot(step.x, step.y);
      this.flipped = flippedFor(step.x, this.flipped);
    } else {
      this.walked = 0;
    }
    const frame = walkFrame(this.walked, art.walkFramePx);
    if (frame !== this.shownFrame) {
      this.shownFrame = frame;
      this.sprite.setTexture(this.frameKeys[frame]);
    }
    this.sprite.setFlipX(this.flipped);
  }

  // Redraws the glow only when its colour changes.
  private drawGlow(color: number): void {
    if (color === this.glowColor) {
      return;
    }
    this.glowColor = color;
    const half = this.hitbox / 2 + GLOW_PX;
    this.glow.clear();
    this.glow.fillStyle(color, 1);
    this.glow.fillRect(-half, -half, half * 2, half * 2);
  }

  // Brief white flash on a hit, so the player sees the creature take damage.
  // Called when it flashes, for the snapshot's events (Network play 04a).
  onFlash: (() => void) | null = null;

  flash(): void {
    this.onFlash?.();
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
    const filled = Math.ceil((this.hitbox * Math.max(0, hp)) / maxHp);
    this.bar.clear();
    this.bar.fillStyle(BAR_TRACK_COLOR, 1);
    this.bar.fillRect(0, 0, this.hitbox, BAR_HEIGHT);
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

// The texture key for a creature type, made if it is not there yet: the placeholder in the type's colour, or frame 0 of its art. A body and a minion are
// drawn with the same texture (Raise Dead 01 and 03).
export function creatureTextureKey(scene: Phaser.Scene, type: EnemyType): string {
  return type.art ? monsterTextureKeys(scene, type.art)[0] : ensureSpriteTexture(scene, type.color ?? BODY_COLOR);
}

// The textures of a sheet's frames, made once from the loaded frames (art/loadMonsterSheets.ts), as drawn: a monster is not recoloured.
function monsterTextureKeys(scene: Phaser.Scene, art: EnemyArt): string[] {
  const keys: string[] = [];
  for (let f = 0; f < MONSTER_WALK_FRAMES; f++) {
    const key = monsterSpriteKey(art.sheet, f);
    keys.push(key);
    if (scene.textures.exists(key)) {
      continue;
    }
    const frame = storedFrame(art.sheet, f);
    if (!frame) {
      throw new Error(`The monster sheet art/monsters/${art.sheet} (frame ${f}) is not loaded.`);
    }
    const canvas = scene.textures.createCanvas(key, art.size, art.size);
    if (!canvas) {
      throw new Error(`Could not make the monster texture ${key}.`);
    }
    canvas.context.putImageData(new ImageData(Uint8ClampedArray.from(frame.rgba), art.size, art.size), 0, 0);
    canvas.refresh();
  }
  return keys;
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
