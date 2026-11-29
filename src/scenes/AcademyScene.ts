import Phaser from "phaser";
import { MAP_BORDER_PX, MAP_COLS, MAP_HEIGHT_PX, MAP_ROWS, MAP_WIDTH_PX, TILE_SIZE } from "../config/map";
import { Whelp } from "../entities/Whelp";
import { InputActions } from "../input/InputActions";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;

// Academy map: a flat ground grid inside a visible boundary. The whelp moves from its spawn point,
// driven by named input actions (PRD 03). No HUD or obstacles yet.
export class AcademyScene extends Phaser.Scene {
  whelp!: Whelp;
  actions!: InputActions;

  constructor() {
    super("AcademyScene");
  }

  create(): void {
    this.drawMap();
    this.whelp = new Whelp(this);
    this.actions = new InputActions(this);
    this.fitCamera(this.scale.width, this.scale.height);

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      this.fitCamera(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
  }

  update(_time: number, delta: number): void {
    this.actions.update();
    this.whelp.move(this.actions.move, delta / 1000);
  }

  private drawMap(): void {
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
  }

  // Whole-number zoom when the map fits at 1x or more keeps pixels crisp.
  // Below 1x the map is scaled down to fit the screen (may soften slightly).
  private fitCamera(width: number, height: number): void {
    const cam = this.cameras.main;
    const fit = Math.min(width / MAP_WIDTH_PX, height / MAP_HEIGHT_PX);
    const zoom = fit >= 1 ? Math.floor(fit) : fit;

    cam.setSize(width, height);
    cam.setZoom(zoom);
    cam.centerOn(MAP_WIDTH_PX / 2, MAP_HEIGHT_PX / 2);
  }
}
