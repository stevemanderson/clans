import Phaser from "phaser";
import { CREATURE_SIZE } from "../config/creature";
import { Body, bodyOpacity } from "../state/body";
import { creatureTextureKey } from "./Creature";

// A defeated creature's body (Raise Dead 01, REQ-164): the creature's sprite, dimmed and flattened, with no bar and no glow.
// Placeholder art; nothing else depends on it.
const BODY_TINT = 0x777777;
// How much of its height the body keeps, so it reads as lying down.
const FLAT_SCALE = 0.45;
// Above the ground and the obstacles, below the living creatures (9) and their glow (8.5), and so below the whelps.
const BODY_DEPTH = 8;

// One body on the map. It shows a Body and is removed with destroy().
export class BodyView {
  // Map-space objects, for the HUD camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, body: Body) {
    const key = creatureTextureKey(scene, body.type);
    // The sprite's centre sits at the creature's centre, then sinks half the height it lost, so the body lies on the ground it fell on. A type with
    // art (frame 0, facing left) is flattened on its feet, at the bottom of its drawing, which is half its size below the hitbox at the centre.
    const dropPx = (CREATURE_SIZE * (1 - FLAT_SCALE)) / 2;
    const sprite = body.type.art
      ? scene.add.image(Math.round(body.position.x), Math.round(body.position.y) + body.type.art.size / 2, key).setOrigin(0.5, 1)
      : scene.add.image(Math.round(body.position.x), Math.round(body.position.y + dropPx), key);
    this.sprite = sprite.setDepth(BODY_DEPTH).setScale(1, FLAT_SCALE).setTint(BODY_TINT);
    this.objects = [this.sprite];
  }

  // Sets this frame's opacity: solid, then fading over the last seconds.
  show(body: Body): void {
    this.sprite.setAlpha(bodyOpacity(body));
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
