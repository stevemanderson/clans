import Phaser from "phaser";
import { ATTACK_RANGE_PX } from "../config/combat";
import { Vec2 } from "../state/movement";

// A short arc drawn from the whelp toward the creature on each swing (PRD 07 feedback).
// It is drawn at the attack's reach, so it also shows how far the swing goes, hit or miss.
const ARC_COLOR = 0xfff3c4;
const ARC_HALF_ANGLE = 0.7;
const ARC_LINE_PX = 2;
const ARC_MS = 160;
const ARC_DEPTH = 11;

// Plays one swing arc from `from` toward `to`, then removes it. The HUD camera ignores it, as for every map-space object.
export function playSwingArc(scene: Phaser.Scene, from: Vec2, to: Vec2, hudCamera: Phaser.Cameras.Scene2D.Camera): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const g = scene.add.graphics().setDepth(ARC_DEPTH);
  g.lineStyle(ARC_LINE_PX, ARC_COLOR, 1);
  g.beginPath();
  g.arc(from.x, from.y, ATTACK_RANGE_PX, angle - ARC_HALF_ANGLE, angle + ARC_HALF_ANGLE, false);
  g.strokePath();
  hudCamera.ignore(g);
  scene.tweens.add({ targets: g, alpha: 0, duration: ARC_MS, onComplete: () => g.destroy() });
}
