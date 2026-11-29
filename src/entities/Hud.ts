import Phaser from "phaser";
import { WHELP_XP_TO_NEXT_LEVEL } from "../config/whelp";
import { hudModel, HudModel, stripHeight } from "../state/hud";
import { WhelpStats } from "../state/whelpStats";

const STRIP_COLOR = 0x141826;
const STRIP_EDGE_COLOR = 0x2c3450;
const TRACK_COLOR = 0x0b0d12;
const HP_COLOR = 0xd9485f;
const XP_COLOR = 0x7fd1ff;
// Placeholder portrait: a coloured square in the whelp's body colour, until real art exists.
const PORTRAIT_COLOR = 0xf2a541;
const PORTRAIT_FRAME_COLOR = 0x1a1020;
const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";

// Bottom status strip (PRD 04): portrait slot, HP bar with numbers, level and XP bar.
// Its objects are drawn by a camera of their own at screen scale (see AcademyScene), so the strip is
// fixed to the screen and never zooms with the map. Add future readouts in `redraw` (PRD 04, Users & Roles).
export class Hud {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly levelText: Phaser.GameObjects.Text;
  private width = 0;
  private height = 0;
  private model: HudModel | null = null;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(0);
    this.hpText = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(1);
    this.levelText = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(1);
    this.objects = [this.graphics, this.hpText, this.levelText];
  }

  // Sizes the strip for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

  // Shows the whelp's values for this frame. Redraws only when a value changed.
  update(stats: WhelpStats): void {
    const next = hudModel(stats, WHELP_XP_TO_NEXT_LEVEL);
    if (this.model && sameModel(this.model, next)) {
      return;
    }
    this.model = next;
    this.redraw();
  }

  private redraw(): void {
    const m = this.model;
    if (!m || this.width <= 0 || this.height <= 0) {
      return;
    }

    const strip = stripHeight(this.height);
    const top = this.height - strip;
    const g = this.graphics;
    g.clear();

    g.fillStyle(STRIP_COLOR, 1);
    g.fillRect(0, top, this.width, strip);
    g.fillStyle(STRIP_EDGE_COLOR, 1);
    g.fillRect(0, top, this.width, 1);

    // Portrait slot: a square on the left, inset by the strip's padding.
    const pad = Math.round(strip * 0.12);
    const side = strip - pad * 2;
    g.fillStyle(PORTRAIT_FRAME_COLOR, 1);
    g.fillRect(pad, top + pad, side, side);
    g.fillStyle(PORTRAIT_COLOR, 1);
    g.fillRect(pad + 1, top + pad + 1, side - 2, side - 2);

    // Two rows of text over a bar: HP, then level and XP.
    const fontPx = Math.max(9, Math.round(strip * 0.18));
    const barH = Math.max(4, Math.round(strip * 0.12));
    const gap = Math.max(1, Math.round(strip * 0.03));
    const rowGap = Math.max(2, Math.round(strip * 0.05));

    this.hpText.setFontSize(fontPx).setText(m.hpText);
    this.levelText.setFontSize(fontPx).setText(m.levelText);
    const textH = Math.ceil(this.hpText.height);
    const rowH = textH + gap + barH;
    const contentH = rowH * 2 + rowGap;
    const y0 = top + Math.round((strip - contentH) / 2);

    const left = pad * 2 + side;
    const barW = Math.max(1, this.width - left - pad);

    const row1Y = y0;
    const row2Y = y0 + rowH + rowGap;
    this.hpText.setPosition(left, row1Y);
    this.levelText.setPosition(left, row2Y);

    drawBar(g, left, row1Y + textH + gap, barW, barH, m.hpFraction, HP_COLOR);
    drawBar(g, left, row2Y + textH + gap, barW, barH, m.xpFraction, XP_COLOR);
  }
}

// Track always drawn, so an empty bar shows as empty rather than missing (PRD 04, edge cases).
function drawBar(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  color: number,
): void {
  g.fillStyle(STRIP_EDGE_COLOR, 1);
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle(TRACK_COLOR, 1);
  g.fillRect(x, y, w, h);
  // Round up, so any progress above zero shows at least one pixel.
  const filled = Math.ceil(w * fill);
  if (filled > 0) {
    g.fillStyle(color, 1);
    g.fillRect(x, y, filled, h);
  }
}

function sameModel(a: HudModel, b: HudModel): boolean {
  return (
    a.hpText === b.hpText &&
    a.hpFraction === b.hpFraction &&
    a.levelText === b.levelText &&
    a.xpFraction === b.xpFraction
  );
}
