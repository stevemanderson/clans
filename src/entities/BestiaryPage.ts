import Phaser from "phaser";
import { ENEMY_TYPES, EnemyType } from "../config/enemy-types";
import { CSS, FONT_FAMILY } from "../config/theme";
import { bestiaryEntryRows, seenCount } from "../state/enemy-types";
import { BestiaryLayout, bestiaryGridPoints, bestiaryLayout, CELL_GAP_PX, clipRectY, COUNT_LINE_EM, gridRowTop, seenText } from "../state/bestiaryLayout";
import type { Band } from "../state/menuPanel";
import { nearestInDirection, Point, Rect, tabAt } from "../state/menu";
import { portraitFor } from "../state/portrait";
import { cellGridRects, CURSOR_COLOR, CURSOR_PX, EDGE_COLOR, FILLED_COLOR } from "./CellGrid";
import { MENU_DEPTH, MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize, PageScroller } from "./MenuPage";
import { RowList } from "./RowList";

// The Bestiary tab (PRD 12, REQ-39; Bestiary grid): a grid of portrait cells, one per enemy type in table order, and the selected type's stats beside it
// or below it. A type the group has not defeated yet is a silhouette with a "?" and shows "???" for its name and every stat (PRD 12b, REQ-100).
// The cursor moves among the cells with the direction keys, and the mouse moving over a cell puts it there, as on the chest page; a click selects too.
// Confirm does nothing, and cancel closes the menu. Read-only: the page draws from the enemy type table and the seen record.
export class BestiaryPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly rows: RowList;
  private readonly context: MenuContext;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly count: Phaser.GameObjects.Text;
  private readonly marks: Phaser.GameObjects.Text[];
  private cursor = 0;
  // The cell the pointer last hovered, so a mouse resting or jittering inside one cell does not take the cursor back from the keys.
  private hoverCell = -1;
  private layout: BestiaryLayout = bestiaryLayout(1000, 12, ENEMY_TYPES.length);
  private cellRects: Rect[] = [];
  private fontPx = 12;
  private countHeight = 0;
  private countGap = 0;
  private shown = false;
  private measured = false;
  // The page's top, and the view it is cut to when it is taller than the panel (the menu scrolls it, as it scrolls the other pages).
  private originY = 0;
  private view: { top: number; height: number } | null = null;
  // A page taller than the panel keeps its text size and scrolls (REQ-BEST-5). It has a cursor, so up and down move it and the scroll follows.
  readonly scroller: PageScroller = {
    lineHeight: () => Math.max(1, Math.round(this.fontPx * 1.3)),
    clip: (viewTop, viewHeight, scrolling) => {
      this.view = scrolling ? { top: viewTop, height: viewHeight } : null;
      this.rows.clip(viewTop, viewHeight, scrolling);
      this.draw();
    },
  };

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    const style = { fontFamily: FONT_FAMILY, color: CSS.muted };
    this.g = scene.add.graphics().setDepth(MENU_DEPTH + 0.5).setVisible(false);
    this.count = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.marks = ENEMY_TYPES.map(() => scene.add.text(0, 0, "", style).setOrigin(0.5, 0.5).setDepth(MENU_TEXT_DEPTH + 1).setVisible(false));
    // Room for the selected type's rows (a name, its stats and its abilities).
    this.rows = new RowList(scene, 16);
    this.objects = [this.g, this.count, ...this.marks, ...this.rows.objects];
  }

  // Opens on the first type (REQ-BEST-6). The selection then stays while the menu is open, across tab changes.
  open(): void {
    this.cursor = 0;
    this.hoverCell = -1;
  }

  // The selected type, or undefined when the table is empty.
  private selected(): EnemyType | undefined {
    return ENEMY_TYPES[Math.min(this.cursor, ENEMY_TYPES.length - 1)];
  }

  // The cursor cell's top and height in the page's own pixels, so scrolling keeps it in view.
  cursorBand(): Band | null {
    if (ENEMY_TYPES.length === 0) {
      return null;
    }
    return { top: gridRowTop(Math.floor(this.cursor / this.layout.cols), this.layout.cell, this.countHeight, this.countGap), height: this.layout.cell };
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    this.fontPx = fontPx;
    this.measured = true;
    const count = ENEMY_TYPES.length;
    const seen = this.context.seen;
    const layout = bestiaryLayout(maxWidth, fontPx, count);
    this.layout = layout;
    this.count.setFontSize(fontPx).setText(seenText(seenCount(ENEMY_TYPES, seen), count));
    this.countHeight = Math.ceil(fontPx * COUNT_LINE_EM);
    this.countGap = Math.round(fontPx * 0.5);
    this.marks.forEach((mark, i) => {
      mark.setFontSize(Math.max(8, Math.round(layout.cell * 0.5))).setText(seen.has(ENEMY_TYPES[i].id) ? "" : "?");
    });
    // The page's height is that of the tallest entry, so it does not change as the cursor moves among types with more or fewer abilities.
    // Built on each measure, so a type seen since the menu last opened shows (the menu measures again on open).
    const tallest = Math.max(0, ...ENEMY_TYPES.map((t) => this.rows.set(bestiaryEntryRows(t, seen), -1, layout.detailWidth, fontPx).height));
    const type = this.selected();
    this.rows.set(type ? bestiaryEntryRows(type, seen) : [], -1, layout.detailWidth, fontPx);
    const body = layout.wide ? Math.max(layout.gridHeight, tallest) : layout.gridHeight + layout.sectionGap + tallest;
    return { width: maxWidth, height: this.countHeight + this.countGap + body };
  }

  place(x: number, y: number): void {
    // The menu always measures first. A page placed before it has been measured draws nothing, not a grid sized from placeholder numbers.
    if (!this.measured) {
      return;
    }
    const layout = this.layout;
    this.originY = y;
    this.count.setPosition(x, y);
    const gridY = y + this.countHeight + this.countGap;
    this.cellRects = cellGridRects(x, gridY, layout.cols, ENEMY_TYPES.length, layout.cell, layout.cell + CELL_GAP_PX, CELL_GAP_PX);
    if (layout.wide) {
      this.rows.place(x + layout.gridWidth + layout.sectionGap, gridY);
    } else {
      this.rows.place(x, gridY + layout.gridHeight + layout.sectionGap);
    }
    this.draw();
  }

  private draw(): void {
    const g = this.g;
    const seen = this.context.seen;
    const view = this.view;
    // Cut to the view when scrolled: a cell partly outside is drawn in part, and a "?" or the count line is shown only when whole inside it.
    const cut = <T extends { y: number; height: number }>(rect: T): T | null => (view ? clipRectY(rect, view.top, view.height) : rect);
    const inside = (top: number, height: number): boolean => !view || (top >= view.top && top + height <= view.top + view.height);
    g.clear();
    this.count.setVisible(this.shown && inside(this.count.y, this.count.height));
    this.cellRects.forEach((r, i) => {
      const portrait = portraitFor(ENEMY_TYPES[i], seen, r);
      const frame = cut(r);
      if (frame) {
        g.fillStyle(FILLED_COLOR, 1).fillRect(frame.x, frame.y, frame.width, frame.height);
        g.lineStyle(1, EDGE_COLOR, 1).strokeRect(frame.x, frame.y, frame.width, frame.height);
      }
      for (const p of portrait.rects) {
        const part = cut({ x: r.x + p.x, y: r.y + p.y, width: p.width, height: p.height, color: p.color });
        if (part) {
          g.fillStyle(part.color, 1).fillRect(part.x, part.y, part.width, part.height);
        }
      }
      const mark = this.marks[i].setPosition(r.x + r.width / 2, r.y + r.height / 2);
      mark.setVisible(this.shown && mark.text !== "" && inside(r.y, r.height));
    });
    const c = this.cellRects[this.cursor];
    const cursorRect = c && cut(c);
    if (cursorRect) {
      g.lineStyle(CURSOR_PX, CURSOR_COLOR, 1).strokeRect(cursorRect.x, cursorRect.y, cursorRect.width, cursorRect.height);
    }
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.g.setVisible(visible);
    this.rows.setVisible(visible);
    this.draw();
  }

  private move(dir: Point): void {
    if (ENEMY_TYPES.length === 0) {
      return;
    }
    this.cursor = nearestInDirection(this.cursor, bestiaryGridPoints(ENEMY_TYPES.length, this.layout.cols), dir);
  }

  up(): void {
    this.move({ x: 0, y: -1 });
  }

  down(): void {
    this.move({ x: 0, y: 1 });
  }

  left(): void {
    this.move({ x: -1, y: 0 });
  }

  right(): void {
    this.move({ x: 1, y: 0 });
  }

  // A click on a cell selects it (REQ-BEST-3).
  click(x: number, y: number): boolean {
    const cell = tabAt(x, y, this.cellRects);
    if (cell < 0) {
      return false;
    }
    this.cursor = cell;
    return true;
  }

  // The pointer entering a cell selects it, and only on entering, so a resting mouse never overrides the keys.
  hover(x: number, y: number): boolean {
    const cell = tabAt(x, y, this.cellRects);
    if (cell === this.hoverCell) {
      return false;
    }
    this.hoverCell = cell;
    if (cell < 0 || cell === this.cursor) {
      return false;
    }
    this.cursor = cell;
    return true;
  }

  confirm(): void {}

  cancel(): boolean {
    return false;
  }
}
