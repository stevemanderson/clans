import Phaser from "phaser";
import { TILE_SIZE } from "../config/map";
import { WHELP_LABEL, WHELP_SIZE } from "../config/whelp";
import { Blocked, Bounds, mapBounds, nextPosition, Vec2 } from "../state/movement";
import { moveSpeedPx, WhelpStats } from "../state/whelpStats";
import { BagStack, Inventory } from "../state/inventory";
import type { GridSize, TileCoord } from "../state/obstacles";

// Placeholder sprite: a small body in the clan's colour with a band of the clan's markings, an outline in the player's
// join colour, and two eyes (Clans 01, REQ-126). Swap this drawing (or the colours) to change the art; nothing else depends on it.
const SPRITE_KEY_PREFIX = "whelp-placeholder-";
const SPRITE_SIZE = WHELP_SIZE;
const EYE_COLOR = 0xffffff;

// The colours a whelp's sprite is drawn in: the body and markings from its clan, the outline from its join colour, so two
// whelps of the same clan are still told apart (REQ-126).
export interface WhelpColors {
  body: number;
  marking: number;
  outline: number;
}

// Draws above the ground and grid (depth 0), so the whelp is never hidden by tiles.
const WHELP_DEPTH = 10;
// The effect glow (Status effects 02, REQ-118): a square of the effect's colour this many pixels wider than the sprite on
// each side, just behind it, as on creatures (entities/Creature.ts). Above creatures (9), below the whelp.
const GLOW_PX = 2;
const GLOW_DEPTH = WHELP_DEPTH - 0.5;
// How long a flash lasts, in milliseconds.
const FLASH_MS = 150;

// One whelp on the map (PRD 02, extended by same-screen-multiplayer-01, -03 and -04). Each whelp shows and moves a
// party member's progress (Academy and Trials 01): its stats and inventory live in the party, outside the scene, so
// they survive a scene restart with the same party. The whelp's position, like everything else scene-only, does not.
export class Whelp {
  readonly label: string = WHELP_LABEL;
  readonly stats: WhelpStats;
  readonly inventory: Inventory;
  // This whelp's room chest (Academy and Trials 05, REQ-79), the same reference as its owner's party.chest.
  readonly chest: (BagStack | null)[];
  readonly sprite: Phaser.GameObjects.Image;
  // The effect glow behind the sprite (Status effects 02). Map-space, like the sprite.
  readonly glow: Phaser.GameObjects.Graphics;
  private glowColor: number | null = null;
  private flashTimer: Phaser.Time.TimerEvent | null = null;
  // Centre of the sprite in world pixels. Kept as a float so slow speeds never stall; drawn at whole pixels.
  position: Vec2;
  // Movement bounds for this whelp's map (Academy and Trials 02), set once from the grid it was made on.
  private readonly bounds: Bounds;

  constructor(
    scene: Phaser.Scene,
    tile: TileCoord,
    colors: WhelpColors,
    stats: WhelpStats,
    inventory: Inventory,
    chest: (BagStack | null)[],
    grid: GridSize,
  ) {
    if (tile.col < 0 || tile.col >= grid.cols || tile.row < 0 || tile.row >= grid.rows) {
      throw new Error(`Whelp spawn (${tile.col}, ${tile.row}) is outside the ${grid.cols}x${grid.rows} map.`);
    }

    this.stats = stats;
    this.inventory = inventory;
    this.chest = chest;
    this.bounds = mapBounds(WHELP_SIZE / 2, grid.cols, grid.rows);
    const spriteKey = ensureSpriteTexture(scene, colors);

    // Centre of the spawn tile. Whole-pixel positions keep the sprite crisp.
    this.position = {
      x: tile.col * TILE_SIZE + TILE_SIZE / 2,
      y: tile.row * TILE_SIZE + TILE_SIZE / 2,
    };
    this.sprite = scene.add.image(this.position.x, this.position.y, spriteKey).setDepth(WHELP_DEPTH);
    this.glow = scene.add.graphics().setDepth(GLOW_DEPTH).setVisible(false);
  }

  // Shows the whelp's effect colour this frame (Status effects 02, REQ-118), or none. Hidden while the whelp is down.
  showEffect(color: number | null): void {
    const visible = color !== null && this.sprite.visible;
    this.glow.setVisible(visible);
    if (!visible) {
      return;
    }
    this.glow.setPosition(Math.round(this.position.x), Math.round(this.position.y));
    if (color !== this.glowColor) {
      this.glowColor = color;
      const half = SPRITE_SIZE / 2 + GLOW_PX;
      this.glow.clear();
      this.glow.fillStyle(color, 1);
      this.glow.fillRect(-half, -half, half * 2, half * 2);
    }
  }

  // A brief flash in `color` when the whelp is healed (Support magic 01, REQ-SUP-5).
  flash(color: number): void {
    this.flashTimer?.remove(false);
    this.sprite.setTintFill(color);
    this.flashTimer = this.sprite.scene.time.delayedCall(FLASH_MS, () => {
      if (this.sprite.active) {
        this.sprite.clearTint();
      }
    });
  }

  // Puts the whelp at a point, for a respawn (PRD 07). The caller restores HP.
  respawnAt(point: Vec2): void {
    this.position = { ...point };
    this.sprite.setPosition(Math.round(this.position.x), Math.round(this.position.y));
  }

  // A downed whelp is off the map until it respawns (REQ-35): its sprite is hidden, and it neither moves nor is drawn.
  setDown(down: boolean): void {
    this.sprite.setVisible(!down);
  }

  // Moves the whelp one frame in the direction given (each axis -1 to 1), stopping at the map boundary
  // and at any position isBlocked reports (obstacles, PRD 05).
  // `speedFactor` slows it while frozen (Status effects 02, REQ-118).
  move(dir: Vec2, dtSec: number, isBlocked: Blocked, speedFactor = 1): void {
    // The speed is read every frame, so a Speed point spent in the pause menu applies from the next frame (PRD 15, REQ-50).
    this.position = nextPosition(this.position, dir, moveSpeedPx(this.stats) * speedFactor, dtSec, this.bounds, isBlocked);
    this.sprite.setPosition(Math.round(this.position.x), Math.round(this.position.y));
  }
}

// One texture per set of colours, made the first time a whelp in those colours is added. Returns the texture key.
function ensureSpriteTexture(scene: Phaser.Scene, colors: WhelpColors): string {
  const key = `${SPRITE_KEY_PREFIX}${[colors.body, colors.marking, colors.outline].map((c) => c.toString(16)).join("-")}`;
  if (scene.textures.exists(key)) {
    return key;
  }

  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const s = SPRITE_SIZE;

  // Outline first, then the body inset by one pixel, then a band of markings across the lower body, then two eyes.
  g.fillStyle(colors.outline, 1);
  g.fillRect(0, 0, s, s);
  g.fillStyle(colors.body, 1);
  g.fillRect(1, 1, s - 2, s - 2);
  g.fillStyle(colors.marking, 1);
  g.fillRect(2, 8, s - 4, 2);
  g.fillStyle(EYE_COLOR, 1);
  g.fillRect(3, 4, 2, 2);
  g.fillRect(7, 4, 2, 2);

  g.generateTexture(key, s, s);
  g.destroy();
  return key;
}
