import Phaser from "phaser";
import { CREATURE_SIZE } from "../config/creature";
import { MINION_FADE_SEC, MINION_GLOW_COLOR } from "../config/minion";
import { bodyOpacity } from "../state/body";
import type { MinionState } from "../state/minion";
import type { EnemyArt } from "../config/enemy-types";
import { creatureTextureKey } from "./Creature";
import { PALETTE } from "../config/theme";
import { BAR_DEPTH, GLOW_BEHIND, standingDepth } from "../state/draw-order";
import { hitboxOf } from "../state/enemy-types";

// A raised minion (Raise Dead 03, REQ-186): its type's sprite with a pale mint glow behind it, so it reads as raised and not wild, and a
// fade over the last seconds of its life, a small HP bar and a white flash when hit (Undead take damage, REQ-197). Placeholder art.
const GLOW_PX = 2;
// The HP bar, as a creature's: a track and a fill above the sprite.
const BAR_WIDTH = CREATURE_SIZE;
const BAR_HEIGHT = 2;
const BAR_GAP = 3;
const BAR_TRACK_COLOR = 0x101a1c;
const BAR_FILL_COLOR = PALETTE.hp;
const HIT_FLASH_MS = 90;

export class MinionView {
  // Map-space objects, for the HUD camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly scene: Phaser.Scene;
  private barHp = -1;
  private readonly art: EnemyArt | undefined;

  constructor(scene: Phaser.Scene, state: MinionState) {
    this.scene = scene;
    this.art = state.type.art;
    const key = creatureTextureKey(scene, state.type);
    // A type with art is centred on its position, as a creature is (Drupal art, REQ-DR-5, REQ-DR-6).
    this.sprite = scene.add.image(state.position.x, state.position.y, key);
    const half = CREATURE_SIZE / 2 + GLOW_PX;
    this.glow = scene.add.graphics();
    this.glow.fillStyle(MINION_GLOW_COLOR, 1);
    this.glow.fillRect(-half, -half, half * 2, half * 2);
    this.bar = scene.add.graphics().setDepth(BAR_DEPTH);
    this.objects = [this.sprite, this.glow, this.bar];
  }

  // Draws the minion at its position, at whole pixels, fading over its last seconds.
  show(state: MinionState): void {
    const x = Math.round(state.position.x);
    const y = Math.round(state.position.y);
    const alpha = bodyOpacity(state, MINION_FADE_SEC);
    this.sprite.setPosition(x, y).setAlpha(alpha);
    this.glow.setPosition(x, y).setAlpha(alpha);
    const depth = standingDepth(state.position.y + hitboxOf(state.type) / 2);
    this.sprite.setDepth(depth);
    this.glow.setDepth(depth - GLOW_BEHIND);
    const top = y - (this.art ? this.art.size : CREATURE_SIZE) / 2;
    this.bar.setPosition(x - BAR_WIDTH / 2, top - BAR_GAP - BAR_HEIGHT).setAlpha(alpha);
    this.drawBar(state.hp, state.maxHp);
  }

  // Brief white flash on a hit (REQ-197).
  flash(): void {
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(HIT_FLASH_MS, () => {
      if (this.sprite.active) {
        this.sprite.clearTint();
      }
    });
  }

  // Redraws the bar only when HP changes.
  private drawBar(hp: number, maxHp: number): void {
    if (hp === this.barHp) {
      return;
    }
    this.barHp = hp;
    const filled = Math.ceil((BAR_WIDTH * Math.max(0, hp)) / Math.max(1, maxHp));
    this.bar.clear();
    this.bar.fillStyle(BAR_TRACK_COLOR, 1);
    this.bar.fillRect(0, 0, BAR_WIDTH, BAR_HEIGHT);
    if (filled > 0) {
      this.bar.fillStyle(BAR_FILL_COLOR, 1);
      this.bar.fillRect(0, 0, filled, BAR_HEIGHT);
    }
  }

  destroy(): void {
    this.sprite.destroy();
    this.glow.destroy();
    this.bar.destroy();
  }
}
