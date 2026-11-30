import Phaser from "phaser";
import { Vec2 } from "../state/movement";

// "Rested" floating text shown over a whelp that uses its own bed (Academy and Trials 04, REQ-78), a
// placeholder for a real sleep effect (PRD open questions). It shows even at full HP (edge cases).
const RESTED_LABEL = "Rested";
const RESTED_COLOR = "#dff3ff";
const RESTED_OFFSET_PX = 14;
const RESTED_RISE_PX = 18;
const RESTED_MS = 900;
const RESTED_DEPTH = 11;

// Plays the "Rested" text above `at`, then removes it. The HUD camera ignores it, as for every map-space object.
export function playRestedText(scene: Phaser.Scene, at: Vec2, hudCamera: Phaser.Cameras.Scene2D.Camera): void {
  const text = scene.add
    .text(at.x, at.y - RESTED_OFFSET_PX, RESTED_LABEL, { fontSize: "12px", color: RESTED_COLOR, fontStyle: "bold" })
    .setOrigin(0.5)
    .setDepth(RESTED_DEPTH);
  hudCamera.ignore(text);
  scene.tweens.add({
    targets: text,
    y: text.y - RESTED_RISE_PX,
    alpha: 0,
    duration: RESTED_MS,
    onComplete: () => text.destroy(),
  });
}
