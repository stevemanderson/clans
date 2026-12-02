import Phaser from "phaser";
import { CREATURE_SIZE } from "../config/creature";
import { MINION_FADE_SEC, MINION_GLOW_COLOR } from "../config/minion";
import { bodyOpacity } from "../state/body";
import type { MinionState } from "../state/minion";
import { creatureTextureKey } from "./Creature";

// A raised minion (Raise Dead 03, REQ-186): its type's sprite with a pale mint glow behind it, so it reads as raised and not wild, and a
// fade over the last seconds of its life. It has no hit bar. Placeholder art; nothing else depends on it.
const GLOW_PX = 2;
// With the living creatures (9), the glow just behind.
const MINION_DEPTH = 9;
const GLOW_DEPTH = MINION_DEPTH - 0.5;

export class MinionView {
  // Map-space objects, for the HUD camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, state: MinionState) {
    this.sprite = scene.add.image(state.position.x, state.position.y, creatureTextureKey(scene, state.type.color)).setDepth(MINION_DEPTH);
    const half = CREATURE_SIZE / 2 + GLOW_PX;
    this.glow = scene.add.graphics().setDepth(GLOW_DEPTH);
    this.glow.fillStyle(MINION_GLOW_COLOR, 1);
    this.glow.fillRect(-half, -half, half * 2, half * 2);
    this.objects = [this.sprite, this.glow];
  }

  // Draws the minion at its position, at whole pixels, fading over its last seconds.
  show(state: MinionState): void {
    const x = Math.round(state.position.x);
    const y = Math.round(state.position.y);
    const alpha = bodyOpacity(state, MINION_FADE_SEC);
    this.sprite.setPosition(x, y).setAlpha(alpha);
    this.glow.setPosition(x, y).setAlpha(alpha);
  }

  destroy(): void {
    this.sprite.destroy();
    this.glow.destroy();
  }
}
