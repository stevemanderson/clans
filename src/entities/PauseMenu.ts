import Phaser from "phaser";
import { MENU_TABS } from "../config/menu-tabs";
import { Rect, stepTab, tabAt } from "../state/menu";
import { MENU_DEPTH, MENU_TEXT_DEPTH, MenuContext, MenuPage } from "./MenuPage";

const BACKDROP_COLOR = 0x0b0d12;
const BACKDROP_ALPHA = 0.7;
const PANEL_COLOR = 0x141826;
const PANEL_EDGE_COLOR = 0x2c3450;
const TAB_COLOR = 0x0b0d12;
const TAB_ACTIVE_COLOR = 0x2c3450;
// Underlines the current tab, so the marked tab is clear without relying on fill colour alone (PRD 10, REQ-28).
const TAB_MARK_COLOR = 0x7fd1ff;
const TAB_MARK_PX = 2;
const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";
// Minimum side gutter, in screen pixels, so the panel never runs to the edge of a small phone screen.
const GUTTER_PX = 16;
// Tab labels shrink to fit the row, but never below this size, in game pixels (PRD 10 edge cases).
const TAB_MIN_FONT_PX = 9;

// The keys the menu acts on this frame. Each is true only on the frame it was pressed.
export interface MenuPresses {
  tabPrev: boolean;
  tabNext: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  cancel: boolean;
}

interface TabRow {
  size: number;
  widths: number[];
  gap: number;
  total: number;
  height: number;
}

// The pause menu (PRD 09, extended by PRD 10): a dimmed screen with a panel. The panel has a row of tabs across its top,
// and the current tab's page below. The menu owns the tabs and the switching, and passes every other input to the current page.
// It is drawn in screen space by the HUD camera, so the map camera ignores its objects (see AcademyScene).
export class PauseMenu {
  // Screen-space objects, for the main camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly tabTexts: Phaser.GameObjects.Text[];
  private readonly pages: MenuPage[];
  private readonly onPointerDown: (pointer: Phaser.Input.Pointer) => void;
  private isOpen = false;
  // Mouse clicks switch tabs only when the scene allows it: the mouse belongs to the keyboard device (same-screen-multiplayer-01, REQ-36).
  private pointerEnabled = true;
  private tabIndex = 0;
  private tabRects: Rect[] = [];
  private width = 0;
  private height = 0;
  private dirty = false;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.graphics = scene.add.graphics().setDepth(MENU_DEPTH);
    this.tabTexts = MENU_TABS.map((tab) =>
      scene.add.text(0, 0, tab.label, { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_TEXT_DEPTH),
    );
    this.pages = MENU_TABS.map((tab) => tab.create(scene, context));
    this.objects = [this.graphics, ...this.tabTexts, ...this.pages.flatMap((page) => page.objects)];
    this.setVisible(false);

    // A click on a tab counts only while the menu is open (PRD 10 edge cases).
    this.onPointerDown = (pointer: Phaser.Input.Pointer): void => {
      if (!this.isOpen || !this.pointerEnabled) {
        return;
      }
      const index = tabAt(pointer.x, pointer.y, this.tabRects);
      if (index >= 0) {
        this.selectTab(index);
        return;
      }
      // Anywhere else on the page goes to the page, so a click on a bag cell works (PRD 16, REQ-58).
      if (this.pages[this.tabIndex].click?.(pointer.x, pointer.y)) {
        this.dirty = true;
      }
    };
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
    });
  }

  // Opens the menu on the first tab (PRD 10, REQ-30).
  openMenu(): void {
    this.isOpen = true;
    this.tabIndex = 0;
    this.dirty = true;
    this.setVisible(true);
  }

  closeMenu(): void {
    this.isOpen = false;
    this.setVisible(false);
  }

  // Turns mouse clicks on the tabs on or off. The scene turns them off unless the device that opened the menu is the mouse's (REQ-36).
  setPointerEnabled(enabled: boolean): void {
    this.pointerEnabled = enabled;
  }

  // Sizes the overlay for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.dirty = true;
  }

  // Applies this frame's keys: tab switches stay with the menu, and everything else goes to the current page (PRD 10, REQ-30).
  // Cancel goes to the page first. When the page does not use it, the menu closes (PRD 16, REQ-60). Returns true when the menu should close.
  // Redraws only when something changed. Does nothing while the menu is closed.
  frame(presses: MenuPresses): boolean {
    if (!this.isOpen) {
      return false;
    }
    const count = this.pages.length;
    if (presses.tabPrev) {
      this.selectTab(stepTab(this.tabIndex, count, -1));
    }
    if (presses.tabNext) {
      this.selectTab(stepTab(this.tabIndex, count, 1));
    }

    const page = this.pages[this.tabIndex];
    if (presses.up) {
      page.up();
    }
    if (presses.down) {
      page.down();
    }
    if (presses.left) {
      page.left();
    }
    if (presses.right) {
      page.right();
    }
    if (presses.confirm) {
      page.confirm();
    }
    const close = presses.cancel && !page.cancel();
    if (presses.up || presses.down || presses.left || presses.right || presses.confirm || presses.cancel) {
      this.dirty = true;
    }

    if (this.dirty) {
      this.redraw();
    }
    return close;
  }

  private selectTab(index: number): void {
    this.tabIndex = index;
    this.dirty = true;
  }

  private setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
    this.tabTexts.forEach((text) => text.setVisible(visible));
    this.pages.forEach((page, i) => page.setVisible(visible && i === this.tabIndex));
  }

  private redraw(): void {
    this.dirty = false;
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) {
      return;
    }
    const g = this.graphics;
    g.clear();

    g.fillStyle(BACKDROP_COLOR, BACKDROP_ALPHA);
    g.fillRect(0, 0, w, h);

    // Text size scales with the shorter side, with a floor so it stays readable on a small phone.
    const fontPx = Math.max(12, Math.round(Math.min(w, h) * 0.04));
    const pad = Math.round(fontPx * 1.2);
    const gap = Math.round(fontPx * 0.8);
    const maxPanelW = w - GUTTER_PX * 2;
    const innerMaxW = maxPanelW - pad * 2;

    // The page is measured first, since its size sets the panel's, and the tab row must fit beside it.
    const page = this.pages[this.tabIndex];
    const pageSize = page.measure(innerMaxW, fontPx);
    const row = this.fitTabRow(innerMaxW, fontPx);

    const panelW = Math.min(maxPanelW, Math.max(pageSize.width, row.total) + pad * 2);
    const panelH = pad + row.height + gap + pageSize.height + pad;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);

    g.fillStyle(PANEL_EDGE_COLOR, 1);
    g.fillRect(panelX - 1, panelY - 1, panelW + 2, panelH + 2);
    g.fillStyle(PANEL_COLOR, 1);
    g.fillRect(panelX, panelY, panelW, panelH);

    // The tab row spans the panel's inner width. Spare width is shared out evenly among the tabs.
    const innerW = panelW - pad * 2;
    const spare = Math.max(0, innerW - row.total) / this.tabTexts.length;
    const tabY = panelY + pad;
    let x = panelX + pad;
    this.tabRects = this.tabTexts.map((text, i) => {
      const rect: Rect = { x, y: tabY, width: row.widths[i] + spare, height: row.height };
      const active = i === this.tabIndex;
      g.fillStyle(active ? TAB_ACTIVE_COLOR : TAB_COLOR, 1);
      g.fillRect(rect.x, rect.y, rect.width, rect.height);
      if (active) {
        g.fillStyle(TAB_MARK_COLOR, 1);
        g.fillRect(rect.x, rect.y + rect.height - TAB_MARK_PX, rect.width, TAB_MARK_PX);
      }
      text.setPosition(Math.round(rect.x + (rect.width - text.width) / 2), Math.round(tabY + (row.height - text.height) / 2));
      x += rect.width + row.gap;
      return rect;
    });

    page.place(panelX + pad, tabY + row.height + gap);
    this.setVisible(true);
  }

  // Sets the tab labels to the largest size, at or below the menu text size, whose row fits in maxWidth.
  // Labels shrink one pixel at a time, down to TAB_MIN_FONT_PX, so the row never runs off a small screen (PRD 10, edge cases).
  private fitTabRow(maxWidth: number, fontPx: number): TabRow {
    const count = this.tabTexts.length;
    let size = fontPx;
    for (;;) {
      const padX = Math.round(size * 0.6);
      const padY = Math.round(size * 0.4);
      const gap = Math.round(size * 0.3);
      this.tabTexts.forEach((text) => text.setFontSize(size));
      const widths = this.tabTexts.map((text) => text.width + padX * 2);
      const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, count - 1);
      const textH = Math.max(0, ...this.tabTexts.map((text) => text.height));
      if (total <= maxWidth || size <= TAB_MIN_FONT_PX) {
        return { size, widths, gap, total, height: textH + padY * 2 };
      }
      size -= 1;
    }
  }
}
