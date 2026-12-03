import Phaser from "phaser";
import { panelRects } from "../config/theme";

// Draws a panel whose fill is (x, y, width, height): shadow, edge, fill and bevel (config/theme.ts). The caller clears the graphics.
// `alpha` is the fill's, for a panel the map shows through.
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number, alpha = 1): void {
  for (const r of panelRects(x, y, width, height, alpha)) {
    g.fillStyle(r.color, r.alpha).fillRect(r.x, r.y, r.width, r.height);
  }
}
