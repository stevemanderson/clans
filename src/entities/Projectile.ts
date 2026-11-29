import Phaser from "phaser";
import { PROJECTILE_RADIUS_PX } from "../config/weapons";
import type { ProjectileState } from "../state/projectile";

// Placeholder art: a small pale dot. Swap the colour or the shape to change it; nothing else depends on it.
const DOT_COLOR = 0xfff3c4;
// Drawn above the creatures and the whelps, below the menu.
const PROJECTILE_DEPTH = 11;

// One projectile on the map (PRD 14, spit). It shows a ProjectileState and is removed with destroy().
export class Projectile {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly dot: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene) {
    this.dot = scene.add.circle(0, 0, PROJECTILE_RADIUS_PX, DOT_COLOR).setDepth(PROJECTILE_DEPTH);
    this.objects = [this.dot];
  }

  show(state: ProjectileState): void {
    this.dot.setPosition(Math.round(state.position.x), Math.round(state.position.y));
  }

  destroy(): void {
    this.dot.destroy();
  }
}
