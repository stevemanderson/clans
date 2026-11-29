import Phaser from "phaser";

const BACKDROP_COLOR = 0x0b0d12;
const BACKDROP_ALPHA = 0.7;
const PANEL_COLOR = 0x141826;
const PANEL_EDGE_COLOR = 0x2c3450;
const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";
const TITLE_TEXT = "Inventory";
// Minimum side gutter, in screen pixels, so the panel never runs to the edge of a small phone screen.
const GUTTER_PX = 16;

// Above the map and the strip.
const MENU_DEPTH = 100;

// The pause menu (PRD 09, REQ-27): a dimmed screen with a panel listing the inventory lines.
// It is drawn in screen space by the HUD camera, so the map camera ignores its objects (see AcademyScene).
// Rows come from state/inventory.ts; this only shows them.
export class PauseMenu {
  // Screen-space objects, for the main camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly rowsText: Phaser.GameObjects.Text;
  private width = 0;
  private height = 0;
  private body = "";

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(MENU_DEPTH);
    this.titleText = scene.add.text(0, 0, TITLE_TEXT, { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_DEPTH + 1);
    this.rowsText = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_DEPTH + 1);
    this.objects = [this.graphics, this.titleText, this.rowsText];
    this.setVisible(false);
  }

  // Sizes the overlay for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.redraw();
  }

  // Shows the menu with these lines when open, and hides it when closed. Redraws only when the lines change.
  show(open: boolean, lines: readonly string[]): void {
    this.setVisible(open);
    if (!open) {
      return;
    }
    const body = lines.join("\n");
    if (body === this.body) {
      return;
    }
    this.body = body;
    this.redraw();
  }

  private setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
    this.titleText.setVisible(visible);
    this.rowsText.setVisible(visible);
  }

  private redraw(): void {
    if (this.width <= 0 || this.height <= 0) {
      return;
    }
    const w = this.width;
    const h = this.height;
    const g = this.graphics;
    g.clear();

    g.fillStyle(BACKDROP_COLOR, BACKDROP_ALPHA);
    g.fillRect(0, 0, w, h);

    // Text size scales with the shorter side, with a floor so it stays readable on a small phone.
    const fontPx = Math.max(12, Math.round(Math.min(w, h) * 0.04));
    this.titleText.setFontSize(fontPx + 4);
    const pad = Math.round(fontPx * 1.2);
    const gap = Math.round(fontPx * 0.8);
    // Rows wrap inside the panel's text width, so a long item name never runs past the panel edge.
    this.rowsText.setFontSize(fontPx).setWordWrapWidth(w - GUTTER_PX * 2 - pad * 2).setText(this.body);
    const contentW = Math.max(this.titleText.width, this.rowsText.width);
    const panelW = Math.min(w - GUTTER_PX * 2, contentW + pad * 2);
    const panelH = pad * 2 + this.titleText.height + gap + this.rowsText.height;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);

    g.fillStyle(PANEL_EDGE_COLOR, 1);
    g.fillRect(panelX - 1, panelY - 1, panelW + 2, panelH + 2);
    g.fillStyle(PANEL_COLOR, 1);
    g.fillRect(panelX, panelY, panelW, panelH);

    this.titleText.setPosition(panelX + pad, panelY + pad);
    this.rowsText.setPosition(panelX + pad, panelY + pad + this.titleText.height + gap);
  }
}
