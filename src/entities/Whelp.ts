import Phaser from "phaser";
import { TILE_SIZE } from "../config/map";
import { WHELP_SIZE } from "../config/whelp";
import type { Sex } from "../config/sex";
import { drawingFor, drawSizeFor } from "../state/whelpArt";
import { whelpFrame } from "../state/whelp-sheets";
import { recolour } from "../state/whelp-recolour";
import { stageForLevel } from "../state/stage";
import { Blocked, Bounds, mapBounds, nextPosition, Vec2 } from "../state/movement";
import { moveSpeedPx, WhelpStats } from "../state/whelpStats";
import { BagStack, Inventory } from "../state/inventory";
import type { GridSize, TileCoord } from "../state/obstacles";

// The sprite: the designer's sheet for the whelp's sex and stage (config/whelp-art.ts, Whelp art 01), recoloured to the clan's body and markings and
// the player's join colour. It stands on the hitbox: the sprite's bottom centre is the bottom centre of the WHELP_SIZE box, and the art is drawn at
// its own size (32, 48 or 64 px) and never scaled. Until Whelp art 02 it shows the walk-down pose, frame 0.
const SPRITE_KEY_PREFIX = "whelp-sheet-";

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
// each side of the hitbox (not of the much larger art), just behind the whelp, as on creatures (entities/Creature.ts). Above creatures (9), below it.
const GLOW_PX = 2;
const GLOW_DEPTH = WHELP_DEPTH - 0.5;
// The sprite's feet are the bottom of the hitbox: its origin is its bottom centre, this far below the whelp's position.
const FEET_OFFSET = WHELP_SIZE / 2;
// How long a flash lasts, in milliseconds.
const FLASH_MS = 150;

// One whelp on the map (PRD 02, extended by same-screen-multiplayer-01, -03 and -04). Each whelp shows and moves a
// party member's progress (Academy and Trials 01): its stats and inventory live in the party, outside the scene, so
// they survive a scene restart with the same party. The whelp's position, like everything else scene-only, does not.
export class Whelp {
  readonly stats: WhelpStats;
  readonly inventory: Inventory;
  // This whelp's room chest (Academy and Trials 05, REQ-79), the same reference as its owner's party.chest.
  readonly chest: (BagStack | null)[];
  readonly sprite: Phaser.GameObjects.Image;
  // The effect glow behind the sprite (Status effects 02). Map-space, like the sprite.
  readonly glow: Phaser.GameObjects.Graphics;
  private glowColor: number | null = null;
  // The texture the sprite shows now, so a change of stage swaps it once.
  private looks: { key: string; size: number };
  private readonly sex: Sex;
  private readonly colors: WhelpColors;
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
    sex: Sex = "male",
  ) {
    if (tile.col < 0 || tile.col >= grid.cols || tile.row < 0 || tile.row >= grid.rows) {
      throw new Error(`Whelp spawn (${tile.col}, ${tile.row}) is outside the ${grid.cols}x${grid.rows} map.`);
    }

    this.stats = stats;
    this.inventory = inventory;
    this.chest = chest;
    this.bounds = mapBounds(WHELP_SIZE / 2, grid.cols, grid.rows);
    this.sex = sex;
    this.colors = colors;
    this.looks = ensureSpriteTexture(scene, colors, sex, stats.level);

    // Centre of the spawn tile. Whole-pixel positions keep the sprite crisp.
    this.position = {
      x: tile.col * TILE_SIZE + TILE_SIZE / 2,
      y: tile.row * TILE_SIZE + TILE_SIZE / 2,
    };
    this.sprite = scene.add.image(this.position.x, this.position.y + FEET_OFFSET, this.looks.key).setOrigin(0.5, 1).setDepth(WHELP_DEPTH);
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
      const half = WHELP_SIZE / 2 + GLOW_PX;
      this.glow.clear();
      this.glow.fillStyle(color, 1);
      this.glow.fillRect(-half, -half, half * 2, half * 2);
    }
  }

  // Swaps the sprite when the level has taken the whelp into a new stage, so it grows in play (REQ-11). Cheap enough to call every frame.
  syncLook(): void {
    const next = ensureSpriteTexture(this.sprite.scene, this.colors, this.sex, this.stats.level);
    if (next.key !== this.looks.key) {
      this.looks = next;
      this.sprite.setTexture(next.key);
      // The glow is drawn at the old size, so it is redrawn at the new one.
      this.glowColor = null;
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
    this.sprite.setPosition(Math.round(this.position.x), Math.round(this.position.y) + FEET_OFFSET);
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
    this.sprite.setPosition(Math.round(this.position.x), Math.round(this.position.y) + FEET_OFFSET);
  }
}

// One texture per drawing and set of colours, made the first time a whelp is drawn so from frame 0 of the walk-down sheet, with the designer's colours
// swapped for the whelp's. Returns the texture key and its side.
function ensureSpriteTexture(scene: Phaser.Scene, colors: WhelpColors, sex: Sex, level: number): { key: string; size: number } {
  const stageId = stageForLevel(level).id;
  const drawing = drawingFor(sex, stageId);
  const size = drawSizeFor(stageId);
  const key = `${SPRITE_KEY_PREFIX}${drawing.id}-down-0-${[colors.body, colors.marking, colors.outline].map((c) => c.toString(16)).join("-")}`;
  if (scene.textures.exists(key)) {
    return { key, size };
  }
  const frame = whelpFrame(drawing.id, "down", 0);
  const canvas = scene.textures.createCanvas(key, size, size);
  if (!canvas) {
    throw new Error(`Could not make the whelp texture ${key}.`);
  }
  const pixels = recolour(frame.rgba, colors);
  canvas.context.putImageData(new ImageData(pixels, size, size), 0, 0);
  canvas.refresh();
  return { key, size };
}
