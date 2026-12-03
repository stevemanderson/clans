import Phaser from "phaser";
import { WHELP_SIZE } from "../config/whelp";
import { Vec2 } from "../state/movement";
import { PALETTE } from "../config/theme";

// A whelp's charge feedback (Clan skills 01, REQ-142): a meter above it that fills as the skill charges and changes look when
// ready, and a line from it along the aim showing where the skill will go. Placeholder art, drawn as map-space graphics.
const METER_WIDTH_PX = 16;
const METER_HEIGHT_PX = 3;
const METER_GAP_PX = 5;
const TRACK_COLOR = PALETTE.backdrop;
const CHARGING_COLOR = 0xffb347;
const READY_COLOR = 0xfff3c4;
const MARKER_COLOR = 0xfff3c4;
const MARKER_ALPHA = 0.5;
const MARKER_LINE_PX = 1;
// Above the whelp (10) and the projectiles (11), below the menu.
const CHARGE_DEPTH = 12;

export class SkillCharge {
  private readonly graphics: Phaser.GameObjects.Graphics;
  // The graphics the HUD camera must ignore, like every map-space object (see AcademyScene.create).
  readonly objects: Phaser.GameObjects.GameObject[];

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(CHARGE_DEPTH).setVisible(false);
    this.objects = [this.graphics];
  }

  // Draws this frame's meter and marker. `fraction` is 0 to 1, `ready` is a full charge, and the marker is `markerPx` long, with a ring
  // of `ringPx` at its end when a skill has one.
  show(position: Vec2, aim: Vec2, fraction: number, ready: boolean, markerPx: number, ringPx = 0): void {
    const g = this.graphics;
    g.clear().setVisible(true);
    g.lineStyle(MARKER_LINE_PX, MARKER_COLOR, MARKER_ALPHA);
    g.beginPath();
    g.moveTo(position.x, position.y);
    g.lineTo(position.x + aim.x * markerPx, position.y + aim.y * markerPx);
    g.strokePath();
    // Raise Dead's ring at the marker's end, showing which bodies will rise (Raise Dead 03, REQ-177).
    if (ringPx > 0) {
      g.lineStyle(MARKER_LINE_PX, MARKER_COLOR, MARKER_ALPHA);
      g.strokeCircle(position.x + aim.x * markerPx, position.y + aim.y * markerPx, ringPx);
    }
    const left = Math.round(position.x - METER_WIDTH_PX / 2);
    const top = Math.round(position.y - WHELP_SIZE / 2 - METER_GAP_PX);
    g.fillStyle(TRACK_COLOR, 1);
    g.fillRect(left - 1, top - 1, METER_WIDTH_PX + 2, METER_HEIGHT_PX + 2);
    g.fillStyle(ready ? READY_COLOR : CHARGING_COLOR, 1);
    g.fillRect(left, top, Math.ceil(METER_WIDTH_PX * fraction), METER_HEIGHT_PX);
  }

  hide(): void {
    this.graphics.clear().setVisible(false);
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
