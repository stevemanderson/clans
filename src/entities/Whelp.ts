import Phaser from "phaser";
import { TILE_SIZE } from "../config/map";
import { WHELP_SIZE } from "../config/whelp";
import type { Sex } from "../config/sex";
import { drawingFor, drawSizeFor, partRects } from "../state/whelpArt";
import { stageForLevel } from "../state/stage";
import { Blocked, Bounds, mapBounds, nextPosition, Vec2 } from "../state/movement";
import { moveSpeedPx, WhelpStats } from "../state/whelpStats";
import { BagStack, Inventory } from "../state/inventory";
import type { GridSize, TileCoord } from "../state/obstacles";

// Placeholder sprite: the drawing for the whelp's sex and stage (config/whelp-art.ts), in the clan's colour with its markings, an outline in the
// player's join colour, and two eyes (Clans 01, REQ-126; Growth stages, REQ-10, REQ-11). Swap the drawings (or the colours) to change the art.
// It is drawn larger as the whelp grows, but the hitbox stays WHELP_SIZE.
const SPRITE_KEY_PREFIX = "whelp-placeholder-";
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
    this.sprite = scene.add.image(this.position.x, this.position.y, this.looks.key).setDepth(WHELP_DEPTH);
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
      const half = this.looks.size / 2 + GLOW_PX;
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

// One texture per drawing, size and set of colours, made the first time a whelp is drawn so. Returns the texture key and its side.
function ensureSpriteTexture(scene: Phaser.Scene, colors: WhelpColors, sex: Sex, level: number): { key: string; size: number } {
  const stageId = stageForLevel(level).id;
  const drawing = drawingFor(sex, stageId);
  const size = drawSizeFor(stageId);
  const key = `${SPRITE_KEY_PREFIX}${drawing.id}-${size}-${[colors.body, colors.marking, colors.outline].map((c) => c.toString(16)).join("-")}`;
  if (scene.textures.exists(key)) {
    return { key, size };
  }

  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const parts = partRects(drawing, size);
  const fill: Record<string, number> = { body: colors.body, marking: colors.marking, eye: EYE_COLOR };

  // The outline first, one pixel outside every part, then the parts in the order the drawing lists them.
  g.fillStyle(colors.outline, 1);
  for (const p of parts) {
    g.fillRect(p.x - 1, p.y - 1, p.w + 2, p.h + 2);
  }
  for (const p of parts) {
    g.fillStyle(fill[p.role], 1);
    g.fillRect(p.x, p.y, p.w, p.h);
  }

  g.generateTexture(key, size, size);
  g.destroy();
  return { key, size };
}
