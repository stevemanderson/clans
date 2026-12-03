import Phaser from "phaser";
import { menuPanel, scrollFor } from "../state/menuPanel";
import type { RowSpec } from "../state/menuRows";
import { drawPanel, drawScrollbar, SCROLLBAR_PX } from "./drawPanel";
import { RowList } from "./RowList";

// The start screen's and the lobby's panel (UI theme 02, REQ-4): a title and a hint area that stay, with the rows between them. The panel
// and the text size come from the viewport alone (state/menuPanel.ts), so the screen keeps one size whatever it shows, and rows that do not
// fit scroll between the title and the hints, with the cursor row in view.
export class MenuScreen {
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly head: RowList;
  private readonly body: RowList;
  private readonly foot: RowList;
  private width = 0;
  private height = 0;
  private scrollY = 0;
  private key = "";
  private headRows: RowSpec[] = [];
  private bodyRows: RowSpec[] = [];
  private footRows: RowSpec[] = [];
  private cursor = -1;

  constructor(scene: Phaser.Scene, bodyCapacity = 48) {
    this.backdrop = scene.add.graphics().setDepth(0);
    this.head = new RowList(scene, 8);
    this.body = new RowList(scene, bodyCapacity);
    this.foot = new RowList(scene, 16);
    for (const list of [this.head, this.body, this.foot]) {
      list.setVisible(true);
    }
  }

  // The rows to show, and the cursor's row among the selectable ones of `body` (-1 for none). Lays out again only when something changed.
  show(head: RowSpec[], body: RowSpec[], foot: RowSpec[], cursor: number): void {
    const key = JSON.stringify([head, body, foot, cursor]);
    if (key === this.key) {
      return;
    }
    this.key = key;
    this.headRows = head;
    this.bodyRows = body;
    this.footRows = foot;
    this.cursor = cursor;
    this.arrange();
  }

  // The viewport changed. The panel and its text are sized again.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.arrange();
  }

  private arrange(): void {
    if (this.width <= 0 || this.height <= 0) {
      return;
    }
    const p = menuPanel(this.width, this.height);
    const g = this.backdrop;
    g.clear();
    drawPanel(g, p.panel.x, p.panel.y, p.panel.width, p.panel.height);
    const { x, y, width: innerW, height: innerH } = p.inner;
    const bottom = y + innerH;

    const hs = this.head.set(this.headRows, -1, innerW, p.fontPx);
    const fs = this.foot.set(this.footRows, -1, innerW, p.fontPx);
    const bs = this.body.set(this.bodyRows, this.cursor, innerW, p.fontPx);
    const line = Math.round(p.fontPx * 1.3);
    // The rows get what the title and the hints leave. A panel too small for even a line of them gives the hints less, so the cursor row stays.
    const bodyTop = y + hs.height;
    const view = Math.max(line, Math.min(bs.height, innerH - hs.height - fs.height));
    const scrolling = bs.height > view;
    this.scrollY = scrollFor(this.scrollY, bs.height, view, this.body.band());

    this.head.place(x, y);
    this.head.clip(y, hs.height, false);
    this.body.place(x, bodyTop - this.scrollY, bodyTop, view);
    this.body.clip(bodyTop, view, scrolling);
    const footTop = bodyTop + view;
    this.foot.place(x, footTop);
    // A hint area taller than what is left of the panel is cut at the panel's edge and never drawn past it.
    this.foot.clip(footTop, Math.max(0, bottom - footTop), footTop + fs.height > bottom);
    if (scrolling) {
      drawScrollbar(g, p.panel.x + p.panel.width - Math.round(p.pad / 2) - SCROLLBAR_PX, bodyTop, view, bs.height, this.scrollY);
    }
  }
}
