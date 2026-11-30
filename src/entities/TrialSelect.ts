import Phaser from "phaser";
import { TrialDef } from "../config/trials";
import { Rect, tabAt } from "../state/menu";
import { MENU_DEPTH, MENU_TEXT_DEPTH } from "./MenuPage";

const BACKDROP_COLOR = 0x0b0d12;
const BACKDROP_ALPHA = 0.7;
const PANEL_COLOR = 0x141826;
const PANEL_EDGE_COLOR = 0x2c3450;
const ROW_CURSOR_COLOR = 0x2c3450;
const TEXT_COLOR = "#e8edf5";
const DESC_COLOR = "#aab4c8";
const FONT_FAMILY = "monospace";
// Minimum side gutter, in screen pixels, so the panel never runs to the edge of a small phone screen (PauseMenu's pattern).
const GUTTER_PX = 16;
const TITLE_TEXT = "Pick a Trial";

// The Trial select menu (Academy and Trials 07, REQ-81, REQ-82): a centred screen-space panel, drawn like the
// pause menu by the HUD camera (see AcademyScene). It is a plain view: the cursor and every press live in the
// scene's own frame loop (state/phase.ts), read from every joined device, not one owner. This entity only
// shows the list at the given cursor row and reports which row a click lands on.
export class TrialSelect {
  // Screen-space objects, for the main camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly names: Phaser.GameObjects.Text[];
  private readonly descriptions: Phaser.GameObjects.Text[];
  private readonly trials: readonly TrialDef[];
  private isOpen = false;
  private width = 0;
  private height = 0;
  private cursor = 0;
  private dirty = true;
  private rowRects: Rect[] = [];

  constructor(scene: Phaser.Scene, trials: readonly TrialDef[]) {
    this.trials = trials;
    const style = { fontFamily: FONT_FAMILY, color: TEXT_COLOR };
    this.backdrop = scene.add.graphics().setDepth(MENU_DEPTH);
    this.g = scene.add.graphics().setDepth(MENU_DEPTH + 1);
    this.title = scene.add.text(0, 0, TITLE_TEXT, style).setDepth(MENU_TEXT_DEPTH);
    this.names = trials.map((t) => scene.add.text(0, 0, t.name, style).setDepth(MENU_TEXT_DEPTH));
    this.descriptions = trials.map((t) =>
      scene.add.text(0, 0, t.description, { fontFamily: FONT_FAMILY, color: DESC_COLOR }).setDepth(MENU_TEXT_DEPTH),
    );
    this.objects = [this.backdrop, this.g, this.title, ...this.names, ...this.descriptions];
    this.setVisible(false);
  }

  // Opens the menu with the cursor on the first row (REQ-81).
  openMenu(): void {
    this.isOpen = true;
    this.cursor = 0;
    this.dirty = true;
    this.setVisible(true);
  }

  closeMenu(): void {
    this.isOpen = false;
    this.setVisible(false);
  }

  // Sizes the overlay for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.dirty = true;
  }

  // Shows the menu with the cursor on this row (REQ-82: any joined device may have moved it this frame).
  // Called every frame the menu is open. Redraws only when the cursor or the layout changed.
  render(cursor: number): void {
    if (!this.isOpen) {
      return;
    }
    if (cursor !== this.cursor) {
      this.cursor = cursor;
      this.dirty = true;
    }
    if (this.dirty) {
      this.redraw();
    }
  }

  // The index of the Trial row at this screen point, or -1 outside every row (REQ-82: the keyboard device's
  // click picks that row at once).
  rowAt(x: number, y: number): number {
    return tabAt(x, y, this.rowRects);
  }

  private setVisible(visible: boolean): void {
    this.backdrop.setVisible(visible);
    this.g.setVisible(visible);
    this.title.setVisible(visible);
    this.names.forEach((t) => t.setVisible(visible));
    this.descriptions.forEach((t) => t.setVisible(visible));
  }

  private redraw(): void {
    this.dirty = false;
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) {
      return;
    }

    const fontPx = Math.max(12, Math.round(Math.min(w, h) * 0.035));
    const descFontPx = Math.max(10, Math.round(fontPx * 0.75));
    const pad = Math.round(fontPx * 1.2);
    const titleGap = Math.round(fontPx * 0.8);
    const nameDescGap = Math.round(fontPx * 0.2);
    const rowGap = Math.round(fontPx * 0.6);
    const maxPanelW = w - GUTTER_PX * 2;
    const innerMaxW = maxPanelW - pad * 2;

    this.title.setFontSize(fontPx);
    this.names.forEach((t) => t.setFontSize(fontPx));
    this.descriptions.forEach((t) => t.setFontSize(descFontPx).setWordWrapWidth(innerMaxW, true));

    const rowHeights = this.trials.map((_, i) => this.names[i].height + nameDescGap + this.descriptions[i].height);
    const rowsH = rowHeights.reduce((sum, rh) => sum + rh, 0) + rowGap * Math.max(0, this.trials.length - 1);

    const contentW = Math.max(
      this.title.width,
      ...this.names.map((t) => t.width),
      ...this.descriptions.map((t) => t.width),
    );
    const panelW = Math.min(maxPanelW, contentW + pad * 2);
    const panelH = pad + this.title.height + titleGap + rowsH + pad;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);

    const bg = this.backdrop;
    bg.clear();
    bg.fillStyle(BACKDROP_COLOR, BACKDROP_ALPHA).fillRect(0, 0, w, h);
    bg.fillStyle(PANEL_EDGE_COLOR, 1).fillRect(panelX - 1, panelY - 1, panelW + 2, panelH + 2);
    bg.fillStyle(PANEL_COLOR, 1).fillRect(panelX, panelY, panelW, panelH);

    this.title.setPosition(panelX + pad, panelY + pad);

    const rowX = panelX + pad;
    const rowW = panelW - pad * 2;
    const g = this.g;
    g.clear();
    let y = panelY + pad + this.title.height + titleGap;
    this.rowRects = this.trials.map((_, i) => {
      const rect: Rect = { x: rowX, y, width: rowW, height: rowHeights[i] };
      if (i === this.cursor) {
        g.fillStyle(ROW_CURSOR_COLOR, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
      }
      this.names[i].setPosition(rect.x, rect.y);
      this.descriptions[i].setPosition(rect.x, rect.y + this.names[i].height + nameDescGap);
      y += rowHeights[i] + rowGap;
      return rect;
    });

    this.setVisible(true);
  }
}
