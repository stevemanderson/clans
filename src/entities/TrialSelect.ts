import Phaser from "phaser";
import { TrialDef } from "../config/trials";
import { trialRowName } from "../state/trials";
import { Rect, tabAt } from "../state/menu";
import { MENU_DEPTH, MENU_TEXT_DEPTH } from "./MenuPage";
import { CSS, FONT_FAMILY, PALETTE } from "../config/theme";
import { drawPanel, drawScrollbar, SCROLLBAR_PX } from "./drawPanel";
import { rowWindow } from "../state/menuPanel";

// Above the list's own panel and cursor fill, so the countdown overlay (Academy and Trials 08, REQ-83) draws
// over them rather than behind.
const COUNTDOWN_DEPTH = MENU_DEPTH + 2;
const COUNTDOWN_TEXT_DEPTH = MENU_DEPTH + 3;

const BACKDROP_COLOR = PALETTE.backdrop;
const BACKDROP_ALPHA = 0.7;
const PANEL_COLOR = PALETTE.panel;
const ROW_CURSOR_COLOR = PALETTE.edge;
const TEXT_COLOR = CSS.text;
const DESC_COLOR = CSS.muted;
// Minimum side gutter, in screen pixels, so the panel never runs to the edge of a small phone screen (PauseMenu's pattern).
const GUTTER_PX = 16;
const TITLE_TEXT = "Pick a Trial";
const COUNTDOWN_BACKDROP_ALPHA = 0.96;

// The Trial select menu (Academy and Trials 07, REQ-81, REQ-82): a centred screen-space panel, drawn like the
// pause menu by the HUD camera (see AcademyScene). It is a plain view: the cursor and every press live in the
// scene's own frame loop (state/phase.ts), read from every joined device, not one owner. This entity only
// shows the list at the given cursor row and reports which row a click lands on. A list taller than the screen scrolls to keep
// the cursor's row in view, and the mouse wheel moves the cursor through it (takeWheel()).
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
  // The rows on screen, the first of them being row `firstRow`.
  private rowRects: Rect[] = [];
  private firstRow = 0;
  private scrollY = 0;
  private scrolls = false;
  private wheel = 0;
  // The list panel's bounds from the last redraw, so the countdown overlay (Academy and Trials 08, REQ-83) can
  // cover exactly the same area.
  private panelX = 0;
  private panelY = 0;
  private panelW = 0;
  private panelH = 0;
  private readonly countdownBackdrop: Phaser.GameObjects.Graphics;
  private readonly countdownName: Phaser.GameObjects.Text;
  private readonly countdownNumber: Phaser.GameObjects.Text;
  private countdownOpen = false;
  private countdownTrialName = "";
  private countdownDisplay = 0;
  private countdownDirty = true;

  // `completed` is the group's completed Trials (Academy and Trials 10, REQ-97). It only changes between scene
  // runs, so each row's name, with its completed mark, is set once here.
  constructor(scene: Phaser.Scene, trials: readonly TrialDef[], completed: ReadonlySet<string>) {
    this.trials = trials;
    const style = { fontFamily: FONT_FAMILY, color: TEXT_COLOR };
    this.backdrop = scene.add.graphics().setDepth(MENU_DEPTH);
    this.g = scene.add.graphics().setDepth(MENU_DEPTH + 1);
    this.title = scene.add.text(0, 0, TITLE_TEXT, style).setDepth(MENU_TEXT_DEPTH);
    this.names = trials.map((t) => scene.add.text(0, 0, trialRowName(t, completed), style).setDepth(MENU_TEXT_DEPTH));
    this.descriptions = trials.map((t) =>
      scene.add.text(0, 0, t.description, { fontFamily: FONT_FAMILY, color: DESC_COLOR }).setDepth(MENU_TEXT_DEPTH),
    );
    this.countdownBackdrop = scene.add.graphics().setDepth(COUNTDOWN_DEPTH);
    this.countdownName = scene.add.text(0, 0, "", style).setDepth(COUNTDOWN_TEXT_DEPTH);
    this.countdownNumber = scene.add.text(0, 0, "", style).setDepth(COUNTDOWN_TEXT_DEPTH);
    this.objects = [
      this.backdrop,
      this.g,
      this.title,
      ...this.names,
      ...this.descriptions,
      this.countdownBackdrop,
      this.countdownName,
      this.countdownNumber,
    ];
    scene.input.on("wheel", (_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (this.isOpen && this.scrolls && !this.countdownOpen) {
        this.wheel += Math.sign(dy);
      }
    });
    this.setVisible(false);
    this.hideCountdown();
  }

  // How many rows the wheel has turned since the last call, down being positive.
  takeWheel(): number {
    const turned = this.wheel;
    this.wheel = 0;
    return turned;
  }

  // Opens the menu with the cursor on the first row (REQ-81).
  openMenu(): void {
    this.isOpen = true;
    this.cursor = 0;
    this.scrollY = 0;
    this.wheel = 0;
    this.dirty = true;
    this.setVisible(true);
  }

  closeMenu(): void {
    this.isOpen = false;
    this.hideCountdown();
    this.setVisible(false);
  }

  // Shows the countdown overlay over the list (Academy and Trials 08, REQ-83): the picked Trial's name and the
  // current number, redrawn only when either changes. The list stays open underneath, cursor on the picked row.
  showCountdown(trialName: string, secondsLeft: number): void {
    const display = Math.max(1, Math.ceil(secondsLeft));
    if (!this.countdownOpen || trialName !== this.countdownTrialName || display !== this.countdownDisplay) {
      this.countdownDirty = true;
    }
    this.countdownOpen = true;
    this.countdownTrialName = trialName;
    this.countdownDisplay = display;
    if (this.dirty) {
      this.redraw();
    }
    if (this.countdownDirty) {
      this.redrawCountdown();
    }
  }

  // Hides the countdown overlay, back to the plain list (a cancel during the countdown, REQ-83).
  hideCountdown(): void {
    this.countdownOpen = false;
    this.countdownBackdrop.setVisible(false);
    this.countdownName.setVisible(false);
    this.countdownNumber.setVisible(false);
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
    const shown = tabAt(x, y, this.rowRects);
    return shown < 0 ? -1 : this.firstRow + shown;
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
    // The panel stops short of the screen's edges; rows that do not fit in it are scrolled to.
    const chromeH = pad + this.title.height + titleGap + pad;
    const panelH = Math.min(h - GUTTER_PX * 2, chromeH + rowsH);
    const viewH = panelH - chromeH;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);
    this.panelX = panelX;
    this.panelY = panelY;
    this.panelW = panelW;
    this.panelH = panelH;
    this.countdownDirty = true;

    const bg = this.backdrop;
    bg.clear();
    bg.fillStyle(BACKDROP_COLOR, BACKDROP_ALPHA).fillRect(0, 0, w, h);
    drawPanel(bg, panelX, panelY, panelW, panelH);

    this.title.setPosition(panelX + pad, panelY + pad);

    const rowX = panelX + pad;
    const rowW = panelW - pad * 2;
    const g = this.g;
    g.clear();
    const listY = panelY + pad + this.title.height + titleGap;
    const shown = rowWindow(rowHeights, rowGap, viewH, this.scrollY, this.cursor);
    this.scrollY = shown.scroll;
    this.firstRow = shown.first;
    this.scrolls = rowsH > viewH;
    this.rowRects = [];
    let y = listY;
    for (let i = shown.first; i < shown.end; i++) {
      const rect: Rect = { x: rowX, y, width: rowW, height: rowHeights[i] };
      if (i === this.cursor) {
        g.fillStyle(ROW_CURSOR_COLOR, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
      }
      this.names[i].setPosition(rect.x, rect.y);
      this.descriptions[i].setPosition(rect.x, rect.y + this.names[i].height + nameDescGap);
      y += rowHeights[i] + rowGap;
      this.rowRects.push(rect);
    }
    drawScrollbar(g, panelX + panelW - Math.round(pad / 2) - SCROLLBAR_PX, listY, viewH, rowsH, Math.min(this.scrollY, rowsH - viewH));

    this.setVisible(true);
    this.names.forEach((t, i) => t.setVisible(i >= shown.first && i < shown.end));
    this.descriptions.forEach((t, i) => t.setVisible(i >= shown.first && i < shown.end));
  }

  // Redraws the countdown overlay over the list panel's own bounds (Academy and Trials 08, REQ-83).
  private redrawCountdown(): void {
    this.countdownDirty = false;
    if (this.panelW <= 0 || this.panelH <= 0) {
      return;
    }
    const nameFontPx = Math.max(12, Math.round(Math.min(this.panelW, this.panelH) * 0.08));
    const numberFontPx = Math.max(24, Math.round(Math.min(this.panelW, this.panelH) * 0.3));
    this.countdownName.setFontSize(nameFontPx).setText(this.countdownTrialName);
    this.countdownNumber.setFontSize(numberFontPx).setText(String(this.countdownDisplay));

    const bg = this.countdownBackdrop;
    bg.clear();
    bg.fillStyle(PANEL_COLOR, COUNTDOWN_BACKDROP_ALPHA).fillRect(this.panelX, this.panelY, this.panelW, this.panelH);

    const cx = this.panelX + this.panelW / 2;
    const nameY = this.panelY + this.panelH * 0.35;
    const numberY = this.panelY + this.panelH * 0.65;
    this.countdownName.setPosition(Math.round(cx - this.countdownName.width / 2), Math.round(nameY - this.countdownName.height / 2));
    this.countdownNumber.setPosition(Math.round(cx - this.countdownNumber.width / 2), Math.round(numberY - this.countdownNumber.height / 2));

    this.countdownBackdrop.setVisible(true);
    this.countdownName.setVisible(true);
    this.countdownNumber.setVisible(true);
  }
}
