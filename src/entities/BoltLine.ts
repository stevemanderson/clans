import Phaser from "phaser";
import { EFFECT_COLORS } from "../config/effects";
import { Vec2 } from "../state/movement";

// Placeholder art for Lightning (Clan skills 03, REQ-159): a jagged line from the whelp to the end of the bolt that fades at once.
const BOLT_COLOR = EFFECT_COLORS.lightning;
const BOLT_LINE_PX = 2;
const SEGMENT_PX = 8;
const JAG_PX = 3;
const BOLT_MS = 180;
// Above the creatures and whelps (10), with the other attack feedback (11).
const BOLT_DEPTH = 11;

// Plays one bolt from `from` to `to`, then removes it. The HUD camera ignores it, as for every map-space object.
export function playBolt(scene: Phaser.Scene, from: Vec2, to: Vec2, hudCamera: Phaser.Cameras.Scene2D.Camera): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const g = scene.add.graphics().setDepth(BOLT_DEPTH);
  g.lineStyle(BOLT_LINE_PX, BOLT_COLOR, 1);
  g.beginPath();
  g.moveTo(from.x, from.y);
  if (len > 0) {
    const nx = -dy / len;
    const ny = dx / len;
    const pieces = Math.floor(len / SEGMENT_PX);
    for (let i = 1; i <= pieces; i++) {
      const t = (i * SEGMENT_PX) / len;
      const jag = (Math.random() * 2 - 1) * JAG_PX;
      g.lineTo(from.x + dx * t + nx * jag, from.y + dy * t + ny * jag);
    }
  }
  g.lineTo(to.x, to.y);
  g.strokePath();
  hudCamera.ignore(g);
  scene.tweens.add({ targets: g, alpha: 0, duration: BOLT_MS, onComplete: () => g.destroy() });
}
