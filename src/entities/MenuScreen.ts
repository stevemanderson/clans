import Phaser from "phaser";
import { menuPanel, scrollFor } from "../state/menuPanel";
import type { RowSpec } from "../state/menuRows";
import { drawPanel, drawScrollbar, SCROLLBAR_PX } from "./drawPanel";
import { RowList } from "./RowList";
import { drawWhelpPreview, WhelpLook } from "./WhelpPreview";

// A picture beside a row: undefined for no box, null for an empty frame, or a whelp.
export type RowPreview = WhelpLook | null | undefined;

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
  private previews: RowPreview[] = [];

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
  show(head: RowSpec[], body: RowSpec[], foot: RowSpec[], cursor: number, previews: RowPreview[] = []): void {
    const key = JSON.stringify([head, body, foot, cursor, previews]);
    if (key === this.key) {
      return;
    }
    this.key = key;
    this.headRows = head;
    this.bodyRows = body;
    this.footRows = foot;
    this.cursor = cursor;
    this.previews = previews;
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
    // With pictures beside the rows, each row is as tall as its picture and the text starts after it.
    // The picture is as big as the room allows, from a line of text up to about two and a half, so on a small screen the rows come before the hints.
    const line = Math.round(p.fontPx * 1.3);
    const pictured = this.previews.some((v) => v !== undefined);
    const box = pictured ? Math.max(line, Math.min(Math.round(p.fontPx * 2.6), Math.floor((innerH - hs.height - line * 3) / Math.max(1, this.previews.length)))) : 0;
    const bs = this.body.set(this.bodyRows, this.cursor, innerW, p.fontPx, box > 0 ? box + Math.round(p.fontPx * 0.6) : 0, box);
    // The rows get what the title and the hints leave. A panel too small for even a line of them gives the hints less, so the cursor row stays.
    const bodyTop = y + hs.height;
    const view = Math.max(line, Math.min(bs.height, Math.max(innerH - hs.height - fs.height, line * 3)));
    const scrolling = bs.height > view;
    this.scrollY = scrollFor(this.scrollY, bs.height, view, this.body.band());

    this.head.place(x, y);
    this.head.clip(y, hs.height, false);
    this.body.place(x, bodyTop - this.scrollY, bodyTop, view);
    this.body.clip(bodyTop, view, scrolling);
    this.previews.forEach((look, i) => {
      const row = this.body.rowBounds(i);
      if (look !== undefined && box > 0 && row.top >= bodyTop && row.top + row.height <= bodyTop + view) {
        drawWhelpPreview(g, x + Math.round(p.fontPx * 0.4), row.top + Math.round((row.height - box) / 2), box, look);
      }
    });
    const footTop = bodyTop + view;
    this.foot.place(x, footTop);
    // A hint area taller than what is left of the panel is cut at the panel's edge and never drawn past it.
    this.foot.clip(footTop, Math.max(0, bottom - footTop), footTop + fs.height > bottom);
    if (scrolling) {
      drawScrollbar(g, p.panel.x + p.panel.width - Math.round(p.pad / 2) - SCROLLBAR_PX, bodyTop, view, bs.height, this.scrollY);
    }
  }
}
