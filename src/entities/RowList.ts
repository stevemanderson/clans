import Phaser from "phaser";
import { CSS, FONT_FAMILY, PALETTE } from "../config/theme";
import { cropFor } from "../state/menuPanel";
import { GAP_EM, RULE_EM, RowSpec, Tone, cursorBand, highlight, rowTops, selectableIndex, valueWidth } from "../state/menuRows";
import type { Band } from "../state/menuPanel";
import { MENU_DEPTH, MENU_TEXT_DEPTH, MenuSize } from "./MenuPage";

const TONES: Record<Tone, string> = { text: CSS.text, muted: CSS.muted, good: CSS.good, bad: CSS.bad, accent: CSS.accent };
const HIGHLIGHT_ALPHA = 0.18;
const MARKER_PX = 2;
// Space between a row's edge and its text, and between a label and its value, in font sizes.
const INSET_EM = 0.4;
const COLUMN_GAP_EM = 1;

// The rows of a menu page, drawn as separate texts so a label and its value sit in their own columns (UI theme 02, REQ-1, REQ-2). A
// selected row gets a filled bar and a marker behind it. One list serves a page for good: its texts and its graphics are made up front
// (the menu gathers a page's objects once) and reused for every set of rows.
export class RowList {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly labels: Phaser.GameObjects.Text[];
  private readonly values: Phaser.GameObjects.Text[];
  private readonly g: Phaser.GameObjects.Graphics;
  private specs: RowSpec[] = [];
  private tops: number[] = [];
  private heights: number[] = [];
  private selected = -1;
  private width = 0;
  private fontPx = 12;
  private x = 0;
  private y = 0;
  private shown = false;
  private indent = 0;
  private offsets: number[] = [];
  // Texts the last clip hid because they are outside the view. Showing the list again must not bring them back.
  private outside = new Set<Phaser.GameObjects.Text>();

  constructor(scene: Phaser.Scene, capacity = 40) {
    this.g = scene.add.graphics().setDepth(MENU_DEPTH + 0.5).setVisible(false);
    const make = (align: string): Phaser.GameObjects.Text =>
      scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: CSS.text, align }).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.labels = Array.from({ length: capacity }, () => make("left"));
    this.values = Array.from({ length: capacity }, () => make("right").setOrigin(1, 0));
    this.objects = [this.g, ...this.labels, ...this.values];
  }

  // Sets the rows and the selected one (the n-th selectable row, or -1 for none), lays them out for `width` at `fontPx`, and returns the size.
  // `indent` leaves room on the left (for a picture beside each row), and `minHeight` makes every row at least that tall, its text centred.
  set(specs: RowSpec[], selectedNth: number, width: number, fontPx: number, indent = 0, minHeight = 0): MenuSize {
    this.indent = indent;
    this.specs = specs.slice(0, this.labels.length);
    this.selected = selectableIndex(this.specs, selectedNth);
    this.width = width;
    this.fontPx = fontPx;
    const inset = Math.round(fontPx * INSET_EM);
    const inner = Math.max(20, width - inset * 2 - indent);
    this.heights = this.specs.map((spec, i) => {
      const label = this.labels[i];
      const value = this.values[i];
      label.setFontSize(fontPx);
      value.setFontSize(fontPx);
      switch (spec.kind) {
        case "line":
          label.setColor(TONES[spec.tone ?? "text"]).setWordWrapWidth(inner).setText(spec.text);
          value.setText("");
          return label.height;
        case "row":
          label.setColor(CSS.muted).setWordWrapWidth(inner).setText(spec.label);
          value.setColor(TONES[spec.tone ?? "text"]).setWordWrapWidth(valueWidth(inner, label.width, Math.round(fontPx * COLUMN_GAP_EM))).setText(spec.value);
          return Math.max(label.height, value.height);
        case "gap":
          label.setText("");
          value.setText("");
          return Math.round(fontPx * GAP_EM);
        case "rule":
          label.setText("");
          value.setText("");
          return Math.max(3, Math.round(fontPx * RULE_EM));
      }
    });
    this.offsets = this.heights.map((h) => (minHeight > h ? Math.round((minHeight - h) / 2) : 0));
    this.heights = this.heights.map((h) => Math.max(h, minHeight));
    for (let i = this.specs.length; i < this.labels.length; i++) {
      this.labels[i].setText("");
      this.values[i].setText("");
    }
    const { tops, total } = rowTops(this.heights);
    this.tops = tops;
    return { width, height: total };
  }

  // Moves the rows so the top-left corner is at (x, y) and draws the highlight and the rules, cut to the view from `viewTop` for `viewHeight`.
  // With no view the whole list shows.
  place(x: number, y: number, viewTop = -1e9, viewHeight = 2e9): void {
    this.x = x;
    this.y = y;
    const inset = Math.round(this.fontPx * INSET_EM);
    this.specs.forEach((spec, i) => {
      const top = y + this.tops[i] + (this.offsets[i] ?? 0);
      this.labels[i].setPosition(x + inset + this.indent, top);
      this.values[i].setPosition(x + this.width - inset, top);
    });
    this.draw(viewTop, viewHeight);
  }

  private draw(viewTop: number, viewHeight: number): void {
    const g = this.g;
    g.clear();
    const mark = this.selected;
    if (mark >= 0 && mark < this.specs.length) {
      const h = highlight(this.x, this.y + this.tops[mark], this.width, this.heights[mark], viewTop, viewHeight, MARKER_PX);
      if (h) {
        g.fillStyle(PALETTE.accent, HIGHLIGHT_ALPHA).fillRect(h.fill.x, h.fill.y, h.fill.width, h.fill.height);
        g.fillStyle(PALETTE.accent, 1).fillRect(h.marker.x, h.marker.y, h.marker.width, h.marker.height);
      }
    }
    this.specs.forEach((spec, i) => {
      if (spec.kind === "rule") {
        const line = highlight(this.x, this.y + this.tops[i] + Math.floor(this.heights[i] / 2), this.width, 1, viewTop, viewHeight, 0);
        if (line) {
          g.fillStyle(PALETTE.edge, 1).fillRect(line.fill.x, line.fill.y, line.fill.width, line.fill.height);
        }
      }
    });
  }

  // Cuts every text to the view, so a scrolled list never draws over the tabs or past the panel, and hides the ones outside it.
  // `scrolling` false shows everything whole.
  clip(viewTop: number, viewHeight: number, scrolling: boolean): void {
    this.draw(scrolling ? viewTop : -1e9, scrolling ? viewHeight : 2e9);
    this.outside.clear();
    this.specs.forEach((_spec, i) => {
      for (const text of [this.labels[i], this.values[i]]) {
        if (!scrolling) {
          text.setCrop().setVisible(this.shown && text.text !== "");
          continue;
        }
        const crop = cropFor(text.y, text.height, viewTop, viewHeight);
        if (crop && text.text !== "") {
          text.setCrop(0, crop.y, text.width, crop.height).setVisible(this.shown);
        } else {
          this.outside.add(text);
          text.setVisible(false);
        }
      }
    });
  }

  // The selected row's top and height in the list's own pixels, so scrolling keeps it in view.
  // The selected row's band, widened at the first and last selectable rows (see cursorBand).
  band(): Band | null {
    return cursorBand(this.specs, this.tops, this.heights, this.selected);
  }

  // Where row `i` is on the screen: its top and height.
  rowBounds(i: number): { top: number; height: number } {
    return { top: this.y + (this.tops[i] ?? 0), height: this.heights[i] ?? 0 };
  }

  // The row under a screen y, as an index into the rows, or -1.
  rowAt(screenY: number): number {
    const local = screenY - this.y;
    for (let i = 0; i < this.specs.length; i++) {
      if (local >= this.tops[i] && local < this.tops[i] + this.heights[i]) {
        return i;
      }
    }
    return -1;
  }

  // The height of one line of text, for scrolling by a line.
  lineHeight(): number {
    return Math.max(1, Math.round(this.fontPx * 1.3));
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.g.setVisible(visible);
    this.specs.forEach((_spec, i) => {
      this.labels[i].setVisible(visible && this.labels[i].text !== "" && !this.outside.has(this.labels[i]));
      this.values[i].setVisible(visible && this.values[i].text !== "" && !this.outside.has(this.values[i]));
    });
    for (let i = this.specs.length; i < this.labels.length; i++) {
      this.labels[i].setVisible(false);
      this.values[i].setVisible(false);
    }
  }
}
