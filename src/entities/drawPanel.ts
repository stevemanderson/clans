import Phaser from "phaser";
import { PALETTE, panelRects } from "../config/theme";

// Draws a panel whose fill is (x, y, width, height): shadow, edge, fill and bevel (config/theme.ts). The caller clears the graphics.
// `alpha` is the fill's, for a panel the map shows through.
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number, alpha = 1): void {
  for (const r of panelRects(x, y, width, height, alpha)) {
    g.fillStyle(r.color, r.alpha).fillRect(r.x, r.y, r.width, r.height);
  }
}

export const SCROLLBAR_PX = 3;

// A thin bar showing where a view of `view` pixels sits in `content` pixels, scrolled `scrollY`. Nothing is drawn when the content fits.
export function drawScrollbar(g: Phaser.GameObjects.Graphics, x: number, top: number, view: number, content: number, scrollY: number): void {
  if (content <= view) {
    return;
  }
  const thumb = Math.max(SCROLLBAR_PX * 3, Math.round((view * view) / content));
  const at = Math.round(((view - thumb) * scrollY) / (content - view));
  g.fillStyle(PALETTE.backdrop, 1).fillRect(x, top, SCROLLBAR_PX, view);
  g.fillStyle(PALETTE.accent, 1).fillRect(x, top + at, SCROLLBAR_PX, thumb);
}
