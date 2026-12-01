import Phaser from "phaser";
import { RunSummary } from "../state/trialRun";
import { MENU_DEPTH, MENU_TEXT_DEPTH } from "./MenuPage";

// Placeholder look in the pause menu's style (Academy and Trials 12, open question: screen look).
const BACKDROP_COLOR = 0x0b0d12;
const BACKDROP_ALPHA = 0.7;
const PANEL_COLOR = 0x141826;
const PANEL_EDGE_COLOR = 0x2c3450;
const TEXT_COLOR = "#e8edf5";
const HINT_COLOR = "#aab4c8";
const COMPLETE_COLOR = "#7fd18a";
const FAILED_COLOR = "#ff7a6b";
const FONT_FAMILY = "monospace";
// Minimum side gutter, in screen pixels, so the panel never runs to the edge of a small phone screen (PauseMenu's pattern).
const GUTTER_PX = 16;
const HINT_TEXT = "Confirm to return to the Academy";

// The results and failure screens (Academy and Trials 12, REQ-90, REQ-92): a centred screen-space panel with the
// Trial's name, the outcome, the run's time and each player's XP gained in their whelp's colour, with that player's
// reward items under it (Academy and Trials 13, REQ-91). Drawn by the HUD camera like the pause menu (see
// AcademyScene). A plain view: the text comes from runSummary() in state/trialRun.ts, and the dismiss is read by the
// scene from every joined device (REQ-93).
export class ResultsScreen {
  // Screen-space objects, for the main camera's ignore list.
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly heading: Phaser.GameObjects.Text;
  private readonly time: Phaser.GameObjects.Text;
  private readonly players: Phaser.GameObjects.Text[];
  private readonly items: Phaser.GameObjects.Text[];
  // "The shop has new stock" (Shop 03, REQ-109), hidden when empty.
  private readonly shopLine: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private isOpen = false;
  private width = 0;
  private height = 0;

  // One XP line and one items line per joined player, each in that player's whelp colour; the party is fixed for the run.
  constructor(scene: Phaser.Scene, playerColors: readonly number[]) {
    const style = { fontFamily: FONT_FAMILY, color: TEXT_COLOR };
    this.g = scene.add.graphics().setDepth(MENU_DEPTH);
    this.title = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH);
    this.heading = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH);
    this.time = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH);
    this.players = playerColors.map((color) =>
      scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: cssColor(color) }).setDepth(MENU_TEXT_DEPTH),
    );
    this.items = playerColors.map((color) =>
      scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: cssColor(color), align: "center" }).setDepth(MENU_TEXT_DEPTH),
    );
    this.shopLine = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: COMPLETE_COLOR }).setDepth(MENU_TEXT_DEPTH);
    this.hint = scene.add.text(0, 0, HINT_TEXT, { fontFamily: FONT_FAMILY, color: HINT_COLOR }).setDepth(MENU_TEXT_DEPTH);
    this.objects = [this.g, this.title, this.heading, this.time, ...this.players, ...this.items, this.shopLine, this.hint];
    this.setVisible(false);
  }

  // Shows the screen with this run's summary (REQ-90, REQ-92).
  open(summary: RunSummary, complete: boolean): void {
    this.isOpen = true;
    this.title.setText(summary.trialName);
    this.heading.setText(summary.heading).setColor(complete ? COMPLETE_COLOR : FAILED_COLOR);
    this.time.setText(summary.time);
    this.players.forEach((text, i) => text.setText(summary.players[i] ?? ""));
    this.items.forEach((text, i) => text.setText(summary.items[i] ?? ""));
    this.shopLine.setText(summary.shopLine);
    this.redraw();
  }

  // Sizes the overlay for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    if (this.isOpen) {
      this.redraw();
    }
  }

  // An empty items line (no rewards for that player) stays hidden and takes no room.
  private setVisible(visible: boolean): void {
    this.objects.forEach((o) => (o as Phaser.GameObjects.Graphics).setVisible(visible));
    this.items.forEach((t) => t.setVisible(visible && t.text !== ""));
    this.shopLine.setVisible(visible && this.shopLine.text !== "");
  }

  // The body size, with the heading larger and the hint smaller.
  private setFontSizes(fontPx: number): void {
    this.title.setFontSize(fontPx);
    this.heading.setFontSize(Math.round(fontPx * 1.4));
    this.time.setFontSize(fontPx);
    this.players.forEach((t) => t.setFontSize(fontPx));
    this.items.forEach((t) => t.setFontSize(Math.max(8, Math.round(fontPx * 0.85))));
    this.shopLine.setFontSize(fontPx);
    this.hint.setFontSize(Math.max(8, Math.round(fontPx * 0.75)));
  }

  private redraw(): void {
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) {
      return;
    }
    let fontPx = Math.max(12, Math.round(Math.min(w, h) * 0.035));
    this.setFontSizes(fontPx);
    // On a narrow screen, shrink the text until the widest line and its padding fit inside the gutters, so no line
    // runs past the panel's edge (the panel itself is clamped to the gutters below). The items lines wrap instead
    // (below), so a long split stack doesn't shrink every line on the panel.
    const unwrapped = this.objects.slice(1).filter((o) => !this.items.includes(o as Phaser.GameObjects.Text));
    const widest = (): number => Math.max(...unwrapped.map((o) => (o as Phaser.GameObjects.Text).width));
    const maxPanelW = w - GUTTER_PX * 2;
    if (widest() + Math.round(fontPx * 1.2) * 2 > maxPanelW) {
      fontPx = Math.max(8, Math.floor((fontPx * maxPanelW) / (widest() + Math.round(fontPx * 1.2) * 2)));
      this.setFontSizes(fontPx);
    }
    const pad = Math.round(fontPx * 1.2);
    // Each items line wraps to the widest the panel can be, so it can run onto a second line but never past the edge.
    this.items.forEach((t) => t.setWordWrapWidth(Math.max(1, maxPanelW - pad * 2)));
    const lineGap = Math.round(fontPx * 0.4);
    const blockGap = Math.round(fontPx * 0.9);

    // Blocks top to bottom, with a wider gap between blocks than between the player lines. Each player's items
    // line sits under their XP line; an empty one is left out.
    const rows: { text: Phaser.GameObjects.Text; gapBefore: number }[] = [
      { text: this.title, gapBefore: 0 },
      { text: this.heading, gapBefore: lineGap },
      { text: this.time, gapBefore: blockGap },
      ...this.players.flatMap((text, i) => [
        { text, gapBefore: i === 0 ? blockGap : lineGap },
        ...(this.items[i].text !== "" ? [{ text: this.items[i], gapBefore: lineGap }] : []),
      ]),
      ...(this.shopLine.text !== "" ? [{ text: this.shopLine, gapBefore: blockGap }] : []),
      { text: this.hint, gapBefore: blockGap },
    ];
    const contentW = Math.max(...rows.map((r) => r.text.width));
    const contentH = rows.reduce((sum, r) => sum + r.gapBefore + r.text.height, 0);
    const panelW = Math.min(w - GUTTER_PX * 2, contentW + pad * 2);
    const panelH = contentH + pad * 2;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);

    const g = this.g;
    g.clear();
    g.fillStyle(BACKDROP_COLOR, BACKDROP_ALPHA).fillRect(0, 0, w, h);
    g.fillStyle(PANEL_EDGE_COLOR, 1).fillRect(panelX - 1, panelY - 1, panelW + 2, panelH + 2);
    g.fillStyle(PANEL_COLOR, 1).fillRect(panelX, panelY, panelW, panelH);

    let y = panelY + pad;
    for (const row of rows) {
      y += row.gapBefore;
      row.text.setPosition(Math.round(panelX + (panelW - row.text.width) / 2), Math.round(y));
      y += row.text.height;
    }
    this.setVisible(true);
  }
}

// A 0xRRGGBB colour as the CSS string Phaser text takes.
function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
