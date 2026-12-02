import Phaser from "phaser";
import type { ProjectileState } from "../state/projectile";
import { Vec2 } from "../state/movement";

// Placeholder art for Fireball (Clan skills 02, REQ-152): an orange ball in flight, and a ring that fades where it bursts.
const BALL_RADIUS_PX = 4;
const BALL_COLOR = 0xff8a2a;
const BALL_CORE_COLOR = 0xffe08a;
const RING_COLOR = 0xff8a2a;
const RING_LINE_PX = 2;
const RING_MS = 280;
// Above the creatures and whelps (10), with the other projectiles (11).
const FIREBALL_DEPTH = 11;

// One fireball in flight. It shows a ProjectileState and is removed with destroy().
export class Fireball {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly ball: Phaser.GameObjects.Arc;
  private readonly core: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene) {
    this.ball = scene.add.circle(0, 0, BALL_RADIUS_PX, BALL_COLOR).setDepth(FIREBALL_DEPTH);
    this.core = scene.add.circle(0, 0, BALL_RADIUS_PX / 2, BALL_CORE_COLOR).setDepth(FIREBALL_DEPTH);
    this.objects = [this.ball, this.core];
  }

  show(state: ProjectileState): void {
    const x = Math.round(state.position.x);
    const y = Math.round(state.position.y);
    this.ball.setPosition(x, y);
    this.core.setPosition(x, y);
  }

  destroy(): void {
    this.ball.destroy();
    this.core.destroy();
  }
}

// Plays the burst: a ring at the burst's radius that fades, then removes itself. The HUD camera ignores it, as for every map-space object.
export function playBurstRing(scene: Phaser.Scene, at: Vec2, radiusPx: number, hudCamera: Phaser.Cameras.Scene2D.Camera, color = RING_COLOR): void {
  const ring = scene.add.circle(at.x, at.y, radiusPx).setStrokeStyle(RING_LINE_PX, color, 1).setDepth(FIREBALL_DEPTH);
  hudCamera.ignore(ring);
  scene.tweens.add({ targets: ring, alpha: 0, duration: RING_MS, onComplete: () => ring.destroy() });
}
