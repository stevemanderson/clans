import Phaser from "phaser";
import { propImage } from "../art/loadPropArt";
import type { PropPlacement } from "../config/props";
import { standingDepth } from "../state/draw-order";
import { propDef, propPosition } from "../state/props";

// Above the ground, below the obstacles, the loot and everyone standing.
const SHADOW_DEPTH = 4;

// Draws each prop and its shadow (Map props). The rules live in state/props.ts; this only shows them.
export class Props {
  // Every prop image. The HUD camera must ignore these (see AcademyScene).
  readonly objects: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, placements: readonly PropPlacement[]) {
    for (const p of placements) {
      const def = propDef(p.kind);
      const { x, y, baseY } = propPosition(p);
      if (def.shadow) {
        this.add(scene, `${def.id}-shadow`, x, y, SHADOW_DEPTH);
      }
      this.add(scene, def.id, x, y, standingDepth(baseY));
    }
  }

  private add(scene: Phaser.Scene, name: string, x: number, y: number, depth: number): void {
    const key = `prop-${name}`;
    if (!scene.textures.exists(key)) {
      scene.textures.addImage(key, propImage(name));
    }
    this.objects.push(scene.add.image(x, y, key).setOrigin(0, 0).setDepth(depth));
  }
}
