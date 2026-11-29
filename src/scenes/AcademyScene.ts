import Phaser from "phaser";
import { MAP_BORDER_PX, MAP_COLS, MAP_HEIGHT_PX, MAP_ROWS, MAP_WIDTH_PX, TILE_SIZE } from "../config/map";
import { Hud } from "../entities/Hud";
import { Whelp } from "../entities/Whelp";
import { InputActions } from "../input/InputActions";
import { stripHeight } from "../state/hud";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;

// Academy map: a flat ground grid inside a visible boundary. The whelp moves from its spawn point,
// driven by named input actions (PRD 03). The bottom status strip shows the whelp's HP, level and XP (PRD 04).
export class AcademyScene extends Phaser.Scene {
  whelp!: Whelp;
  actions!: InputActions;
  hud!: Hud;
  private hudCamera!: Phaser.Cameras.Scene2D.Camera;

  constructor() {
    super("AcademyScene");
  }

  create(): void {
    const map = this.drawMap();
    this.whelp = new Whelp(this);
    this.actions = new InputActions(this);

    // Two cameras. The main camera shows the map above the strip, so the strip never covers the whelp (REQ-14).
    // The HUD camera draws the strip at zoom 1, so it stays fixed to the screen. Each camera ignores the other's objects.
    this.hud = new Hud(this);
    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, "hud");
    this.cameras.main.ignore(this.hud.objects);
    // Rule: any new map-space object must be added to this ignore list, or the HUD camera draws a copy on the strip.
    this.hudCamera.ignore([map, this.whelp.sprite]);

    this.layout(this.scale.width, this.scale.height);
    this.hud.update(this.whelp.stats);

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      this.layout(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
  }

  update(_time: number, delta: number): void {
    this.actions.update();
    this.whelp.move(this.actions.move, delta / 1000);
    this.hud.update(this.whelp.stats);
  }

  // Sizes the map area above the strip, then the strip itself, for the current screen size.
  private layout(width: number, height: number): void {
    const strip = stripHeight(height);
    this.fitCamera(width, height - strip);
    this.hudCamera.setViewport(0, 0, width, height);
    this.hud.layout(width, height);
  }

  private drawMap(): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();

    g.fillStyle(GROUND_COLOR, 1);
    g.fillRect(0, 0, MAP_WIDTH_PX, MAP_HEIGHT_PX);

    // Grid lines are 1px filled rects on whole-pixel positions so they stay sharp.
    g.fillStyle(GRID_COLOR, 1);
    for (let col = 1; col < MAP_COLS; col++) {
      g.fillRect(col * TILE_SIZE, 0, 1, MAP_HEIGHT_PX);
    }
    for (let row = 1; row < MAP_ROWS; row++) {
      g.fillRect(0, row * TILE_SIZE, MAP_WIDTH_PX, 1);
    }

    g.fillStyle(BOUNDARY_COLOR, 1);
    g.fillRect(0, 0, MAP_WIDTH_PX, MAP_BORDER_PX);
    g.fillRect(0, MAP_HEIGHT_PX - MAP_BORDER_PX, MAP_WIDTH_PX, MAP_BORDER_PX);
    g.fillRect(0, 0, MAP_BORDER_PX, MAP_HEIGHT_PX);
    g.fillRect(MAP_WIDTH_PX - MAP_BORDER_PX, 0, MAP_BORDER_PX, MAP_HEIGHT_PX);
    return g;
  }

  // Whole-number zoom when the map fits at 1x or more keeps pixels crisp.
  // Below 1x the map is scaled down to fit the screen (may soften slightly).
  // The map camera covers the given area only (the screen above the strip).
  private fitCamera(width: number, height: number): void {
    const cam = this.cameras.main;
    const fit = Math.min(width / MAP_WIDTH_PX, Math.max(1, height) / MAP_HEIGHT_PX);
    const zoom = fit >= 1 ? Math.floor(fit) : fit;

    cam.setViewport(0, 0, width, height);
    cam.setZoom(zoom);
    cam.centerOn(MAP_WIDTH_PX / 2, MAP_HEIGHT_PX / 2);
  }
}
