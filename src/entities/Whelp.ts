import Phaser from "phaser";
import { TILE_SIZE } from "../config/map";
import { WHELP_SIZE, WALK_FRAME_PX } from "../config/whelp";
import { WhelpDirection } from "../config/whelp-art";
import { GLOW_BEHIND, standingDepth, WHELP_AHEAD } from "../state/draw-order";
import { facingFor, walkFrame, whelpSpriteKey } from "../state/whelpWalk";
import type { Sex } from "../config/sex";
import { drawingFor, drawSizeFor } from "../state/whelpArt";
import { whelpFrame, whelpFrameCount } from "../state/whelp-sheets";
import { recolour } from "../state/whelp-recolour";
import { stageForLevel } from "../state/stage";
import { Blocked, Bounds, mapBounds, nextPosition, Vec2 } from "../state/movement";
import { moveSpeedPx, WhelpStats } from "../state/whelpStats";
import { BagStack, Inventory } from "../state/inventory";
import { GEAR_LAYER_ORDER } from "../config/equipment";
import { dressFrame, gearKey, GearLayer, gearLayers } from "../state/gear";
import type { ItemDef } from "../config/items";
import type { GridSize, TileCoord } from "../state/obstacles";

// The sprite: the designer's sheet for the whelp's sex and stage (config/whelp-art.ts, Whelp art 01), recoloured to the clan's body and markings and
// the player's join colour. It is centred on the whelp's position, so the WHELP_SIZE hitbox is at the centre of the drawing, and the art is drawn at
// its own size (32, 48 or 64 px) and never scaled. It faces the way it last moved and plays its walk by distance walked (Whelp art 02).
// What the whelp wears is drawn into the same texture, frame by frame, so gear moves with it (Inventory preview, REQ-PREVIEW-8).

// The colours a whelp's sprite is drawn in: the body and markings from its clan, the outline from its join colour, so two
// whelps of the same clan are still told apart (REQ-126).
export interface WhelpColors {
  body: number;
  marking: number;
  outline: number;
}

// The effect glow (Status effects 02, REQ-118): a square of the effect's colour this many pixels wider than the sprite on
// each side of the hitbox (not of the much larger art), just behind the whelp, as on creatures (entities/Creature.ts).
const GLOW_PX = 2;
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
  // The way the whelp faces (down at the start and after a respawn) and the distance in pixels it has walked since it last stood still.
  private facing: WhelpDirection = "down";
  private walked = 0;
  // What the sprite shows now, so a frame that changes none of it does no work and makes no string.
  private shownStage = "";
  private shownFacing: WhelpDirection = "down";
  private shownFrame = -1;
  // The items the sprite was last drawn wearing, in GEAR_LAYER_ORDER.
  private readonly shownWorn: (ItemDef | null)[] = [];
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
    this.looks = ensureSpriteTexture(scene, colors, sex, stats.level, this.facing, 0, gearLayers(inventory.equipped));

    // Centre of the spawn tile. Whole-pixel positions keep the sprite crisp.
    this.position = {
      x: tile.col * TILE_SIZE + TILE_SIZE / 2,
      y: tile.row * TILE_SIZE + TILE_SIZE / 2,
    };
    this.sprite = scene.add.image(this.position.x, this.position.y, this.looks.key);
    this.glow = scene.add.graphics().setVisible(false);
    this.sortByGround();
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

  // Shows the right sheet and frame for the stage, the facing, the distance walked and what is worn, swapping the texture only when it changes. It runs every
  // frame, so it also grows the whelp into a new stage (Growth stages, REQ-11) and keeps its facing and walk step across the change (REQ-WB-5).
  syncLook(): void {
    this.sortByGround();
    const stageId = stageForLevel(this.stats.level).id;
    const frames = whelpFrameCount(drawingFor(this.sex, stageId).id, this.facing);
    const frameNo = this.forcedFrame === null ? walkFrame(this.walked, WALK_FRAME_PX, frames) : this.forcedFrame % frames;
    const worn = this.inventory.equipped;
    const sameGear = GEAR_LAYER_ORDER.every((slot, i) => worn[slot] === this.shownWorn[i]);
    if (sameGear && stageId === this.shownStage && this.facing === this.shownFacing && frameNo === this.shownFrame) {
      return;
    }
    this.shownStage = stageId;
    this.shownFacing = this.facing;
    this.shownFrame = frameNo;
    GEAR_LAYER_ORDER.forEach((slot, i) => (this.shownWorn[i] = worn[slot]));
    const next = ensureSpriteTexture(this.sprite.scene, this.colors, this.sex, this.stats.level, this.facing, frameNo, gearLayers(worn));
    if (next.key !== this.looks.key) {
      this.looks = next;
      this.sprite.setTexture(next.key);
    }
  }

  // Draws the whelp and its glow in order of where it stands, among the creatures and props (Map props, REQ-PROP-3).
  private sortByGround(): void {
    const depth = standingDepth(this.position.y + WHELP_SIZE / 2) + WHELP_AHEAD;
    this.sprite.setDepth(depth);
    this.glow.setDepth(depth - GLOW_BEHIND);
  }

  // The whelp is not walking this frame (stalled, rooted, in a menu, down): it shows its idle pose, frame 0, and its step starts again.
  stand(): void {
    this.walked = 0;
    this.syncLook();
  }

  // A brief flash in `color` when the whelp is healed (Support magic 01, REQ-SUP-5).
  // Called when it flashes, for the snapshot's events (Network play 04a).
  onFlash: ((color: number) => void) | null = null;

  // On a joiner's screen the walk frame comes from the host's snapshot and not from steps taken here (Network play 04b).
  private forcedFrame: number | null = null;

  // Places the whelp from a snapshot: where it stands, which way it faces, which walk frame it shows, and whether it is down. It takes no step of its own.
  showRemote(point: Vec2, face: WhelpDirection, frame: number, down: boolean): void {
    this.position = { x: point.x, y: point.y };
    this.sprite.setPosition(Math.round(point.x), Math.round(point.y));
    this.facing = face;
    this.forcedFrame = frame;
    this.sprite.setVisible(!down);
    this.syncLook();
  }

  // The facing and walk frame it shows now, for the snapshot, worked out as syncLook does.
  lookState(): { face: string; frame: number } {
    const stageId = stageForLevel(this.stats.level).id;
    return { face: this.facing, frame: walkFrame(this.walked, WALK_FRAME_PX, whelpFrameCount(drawingFor(this.sex, stageId).id, this.facing)) };
  }

  flash(color: number): void {
    this.onFlash?.(color);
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
    this.facing = "down";
    this.stand();
  }

  // A downed whelp is off the map until it respawns (REQ-35): its sprite is hidden, and it neither moves nor is drawn.
  setDown(down: boolean): void {
    this.sprite.setVisible(!down);
    this.stand();
  }

  // Moves the whelp one frame in the direction given (each axis -1 to 1), stopping at the map boundary
  // and at any position isBlocked reports (obstacles, PRD 05).
  // `speedFactor` slows it while frozen (Status effects 02, REQ-118).
  move(dir: Vec2, dtSec: number, isBlocked: Blocked, speedFactor = 1): void {
    // The speed is read every frame, so a Speed point spent in the pause menu applies from the next frame (PRD 15, REQ-50).
    const before = this.position;
    this.position = nextPosition(before, dir, moveSpeedPx(this.stats) * speedFactor, dtSec, this.bounds, isBlocked);
    this.sprite.setPosition(Math.round(this.position.x), Math.round(this.position.y));
    // The facing and the walk follow where the whelp really went, so a whelp pushing on a wall stands still, and one sliding along it faces the slide
    // (Whelp art 02, REQ-WB-1, REQ-WB-3).
    const step = { x: this.position.x - before.x, y: this.position.y - before.y };
    const distance = Math.hypot(step.x, step.y);
    if (distance > 0) {
      this.facing = facingFor(step, this.facing);
      this.walked += distance;
    } else {
      this.walked = 0;
    }
    this.syncLook();
  }
}

// One texture per drawing, stage, direction, frame, set of colours and set of gear, made the first time a whelp is drawn so from the sheet, with the designer's colours
// swapped for the whelp's and the gear drawn over it. The first ask for a direction makes all of its frames, so a step never makes a texture mid-walk. Returns the texture key
// and its side.
function ensureSpriteTexture(scene: Phaser.Scene, colors: WhelpColors, sex: Sex, level: number, direction: WhelpDirection, frameNo: number, gear: readonly GearLayer[]): { key: string; size: number } {
  const stageId = stageForLevel(level).id;
  const drawing = drawingFor(sex, stageId);
  const size = drawSizeFor(stageId);
  const keyFor = (f: number): string => `${whelpSpriteKey(drawing.id, direction, f, colors)}|${stageId}|${gearKey(gear)}`;
  const key = keyFor(frameNo);
  if (scene.textures.exists(key)) {
    return { key, size };
  }
  for (let f = 0; f < whelpFrameCount(drawing.id, direction); f++) {
    const frameKey = keyFor(f);
    if (scene.textures.exists(frameKey)) {
      continue;
    }
    const canvas = scene.textures.createCanvas(frameKey, size, size);
    if (!canvas) {
      throw new Error(`Could not make the whelp texture ${frameKey}.`);
    }
    const pixels = recolour(whelpFrame(drawing.id, direction, f).rgba, colors);
    dressFrame(pixels, size, drawing, stageId, direction, f, gear);
    canvas.context.putImageData(new ImageData(pixels, size, size), 0, 0);
    canvas.refresh();
  }
  return { key, size };
}
