import Phaser from "phaser";
import { BAG_CELLS, BAG_COLS, BAG_ROWS, CHEST_CELLS, CHEST_COLS, CHEST_ROWS } from "../config/items";
import { CELL_EM, CHEST_DETAIL_LINES, chestPageFitFontPx, DETAIL_GAP_EM, DETAIL_LINE_EM, GUTTER_PX, PAD_EM, ROW_EM } from "../state/chestLayout";
import { itemGearLines } from "../state/totals";
import type { Clan } from "../config/clans";
import { BagStack, itemTypeOf, moveStack } from "../state/inventory";
import { MenuPresses, nearestInDirection, Point, Rect, tabAt } from "../state/menu";
import { cellGridRects, CURSOR_COLOR, CURSOR_PX, drawCellGrid, positionCellLabels } from "./CellGrid";
import { MENU_DEPTH, MENU_TEXT_DEPTH } from "./MenuPage";
import { CSS, FONT_FAMILY, PALETTE } from "../config/theme";
import { drawPanel } from "./drawPanel";

const TEXT_COLOR = CSS.text;
const BACKDROP_COLOR = PALETTE.backdrop;
const BACKDROP_ALPHA = 0.7;
const EMPTY_CELL_TEXT = "Empty cell";
const NO_ROOM_TEXT = "No room";

// Layout in units of the menu's font size, so the page scales with the text, as the inventory page's does (PRD 16).
// The sizes that set the panel's height, and the font that makes it fit the screen, are in state/chestLayout.ts.
const COLUMN_GAP_EM = 0.8; // Between the chest grid and the bag.
const CELL_GAP_PX = 2;
const MIN_CELL_PX = 16;

// Where the cursor can stop: every chest cell, then every bag cell, one gap column to the right (REQ-79).
const BAG_BLOCK_COL = CHEST_COLS + 1;
const CURSOR_POINTS: Point[] = [
  ...Array.from({ length: CHEST_CELLS }, (_, i) => ({ x: i % CHEST_COLS, y: Math.floor(i / CHEST_COLS) })),
  ...Array.from({ length: BAG_CELLS }, (_, i) => ({ x: BAG_BLOCK_COL + (i % BAG_COLS), y: Math.floor(i / BAG_COLS) })),
];

// What the chest page reads and changes: the owner's chest and bag cell grids. The scene swaps both when the
// chest opens (Academy and Trials 05, REQ-79), the same pattern as the pause menu's MenuContext.
export interface ChestContext {
  chest: (BagStack | null)[];
  bag: (BagStack | null)[];
  // The opener's clan, so a weapon's Attack line includes the clan's bonus, as the inventory page's does (Chest detail panel, REQ-CHEST-2).
  clan: Clan;
}

// The chest page (Academy and Trials 05, REQ-79): the owner's 12 by 12 chest grid and 6 by 6 bag side by side,
// with one cursor moving across both, as the inventory page's moves between the bag and the equipment slots.
// Confirm on a filled cell moves the whole stack to the other grid, topping up matching stacks there first and
// then filling the first empty cell; whatever doesn't fit stays put. When nothing moves, the detail line reads
// "No room". It freezes play like the pause menu, drawn as its own full-screen page, so only one of the two is
// ever open (AcademyScene owns that rule).
export class ChestPage {
  // Screen-space objects, for the main camera's ignore list (see AcademyScene).
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly context: ChestContext;
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly chestLabels: Phaser.GameObjects.Text[] = [];
  private readonly chestCounts: Phaser.GameObjects.Text[] = [];
  private readonly bagLabels: Phaser.GameObjects.Text[] = [];
  private readonly bagCounts: Phaser.GameObjects.Text[] = [];
  private readonly detail: Phaser.GameObjects.Text;
  private isOpen = false;
  private cursor = 0;
  // The cell the pointer last hovered, so small jitter inside one cell does not take the cursor back from the keys.
  private hoverCell = -1;
  private noRoom = false;
  private width = 0;
  private height = 0;
  private dirty = false;
  private fontPx = 12;
  private cell = 0;
  private rowH = 0;
  private chestRects: Rect[] = [];
  private bagRects: Rect[] = [];

  constructor(scene: Phaser.Scene, context: ChestContext) {
    this.context = context;
    const style = { fontFamily: FONT_FAMILY, color: TEXT_COLOR };
    this.backdrop = scene.add.graphics().setDepth(MENU_DEPTH);
    this.g = scene.add.graphics().setDepth(MENU_TEXT_DEPTH);
    for (let i = 0; i < CHEST_CELLS; i++) {
      this.chestLabels.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1));
      this.chestCounts.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1).setOrigin(1, 1));
    }
    for (let i = 0; i < BAG_CELLS; i++) {
      this.bagLabels.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1));
      this.bagCounts.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1).setOrigin(1, 1));
    }
    this.detail = scene.add.text(0, 0, "", style).setColor(CSS.muted).setDepth(MENU_TEXT_DEPTH + 1);
    this.objects = [
      this.backdrop,
      this.g,
      ...this.chestLabels,
      ...this.chestCounts,
      ...this.bagLabels,
      ...this.bagCounts,
      this.detail,
    ];
    this.setVisible(false);
  }

  // Opens on the chest's first cell (REQ-79).
  openChest(): void {
    this.isOpen = true;
    this.cursor = 0;
    this.hoverCell = -1;
    this.noRoom = false;
    this.dirty = true;
    this.setVisible(true);
  }

  closeChest(): void {
    this.isOpen = false;
    this.setVisible(false);
  }

  // Sizes the overlay for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.dirty = true;
  }

  // Applies this frame's keys (PRD 16's pattern, with no tabs and no submenu). Cancel always closes the page
  // (REQ-79 scope). Redraws only when something changed. Does nothing while the page is closed.
  frame(presses: MenuPresses): boolean {
    if (!this.isOpen) {
      return false;
    }
    // The pointer moving over a cell puts the cursor there and moves nothing (Chest detail panel, REQ-CHEST-5).
    if (presses.hover) {
      this.hover(presses.hover.x, presses.hover.y);
    }
    if (presses.click) {
      this.click(presses.click.x, presses.click.y);
    }
    if (presses.up) {
      this.move({ x: 0, y: -1 });
    }
    if (presses.down) {
      this.move({ x: 0, y: 1 });
    }
    if (presses.left) {
      this.move({ x: -1, y: 0 });
    }
    if (presses.right) {
      this.move({ x: 1, y: 0 });
    }
    if (presses.confirm) {
      this.act(this.cursor);
    }
    if (presses.up || presses.down || presses.left || presses.right || presses.confirm || presses.click) {
      this.dirty = true;
    }
    if (this.dirty) {
      this.redraw();
    }
    return presses.cancel;
  }

  private move(dir: Point): void {
    this.noRoom = false;
    this.cursor = nearestInDirection(this.cursor, CURSOR_POINTS, dir);
  }

  private hover(x: number, y: number): void {
    const chestCell = tabAt(x, y, this.chestRects);
    const bagCell = chestCell >= 0 ? -1 : tabAt(x, y, this.bagRects);
    const cell = chestCell >= 0 ? chestCell : bagCell >= 0 ? CHEST_CELLS + bagCell : -1;
    if (cell !== this.hoverCell) {
      this.hoverCell = cell;
    } else {
      return;
    }
    if (cell >= 0 && cell !== this.cursor) {
      this.cursor = cell;
      this.noRoom = false;
      this.dirty = true;
    }
  }

  // A click on a cell moves the cursor there and moves its stack, as a confirm press would (PRD 16's click rule).
  private click(x: number, y: number): void {
    const chestCell = tabAt(x, y, this.chestRects);
    if (chestCell >= 0) {
      this.cursor = chestCell;
      this.act(chestCell);
      return;
    }
    const bagCell = tabAt(x, y, this.bagRects);
    if (bagCell >= 0) {
      this.cursor = CHEST_CELLS + bagCell;
      this.act(CHEST_CELLS + bagCell);
    }
  }

  // Moves the whole stack under `cursor` to the other grid (REQ-79). An empty cell does nothing, silently.
  // A stack that cannot move at all (the other grid is full) sets noRoom, shown on the detail line.
  private act(cursor: number): void {
    const fromChest = cursor < CHEST_CELLS;
    const from = fromChest ? this.context.chest : this.context.bag;
    const to = fromChest ? this.context.bag : this.context.chest;
    const cell = fromChest ? cursor : cursor - CHEST_CELLS;
    if (!from[cell]) {
      this.noRoom = false;
      return;
    }
    this.noRoom = !moveStack(from, cell, to);
  }

  private measure(maxWidth: number, fontPx: number): { width: number; height: number } {
    this.fontPx = fontPx;
    this.rowH = Math.round(fontPx * ROW_EM);
    const totalCols = CHEST_COLS + BAG_COLS;
    const roomForCells = maxWidth - this.colGap() - (CHEST_COLS - 1) * CELL_GAP_PX - (BAG_COLS - 1) * CELL_GAP_PX;
    this.cell = Math.max(MIN_CELL_PX, Math.min(Math.round(fontPx * CELL_EM), Math.floor(roomForCells / totalCols)));

    for (const t of [...this.chestLabels, ...this.chestCounts, ...this.bagLabels, ...this.bagCounts]) {
      t.setFontSize(fontPx);
    }
    const chestW = CHEST_COLS * this.cell + (CHEST_COLS - 1) * CELL_GAP_PX;
    const bagW = BAG_COLS * this.cell + (BAG_COLS - 1) * CELL_GAP_PX;
    // The detail block is the bag grid's width and a fixed number of lines (REQ-CHEST-1, REQ-CHEST-7).
    this.detail.setFontSize(fontPx).setWordWrapWidth(bagW, true).setMaxLines(CHEST_DETAIL_LINES).setText(this.describe());
    const width = chestW + this.colGap() + bagW;
    const bagHeight = BAG_ROWS * this.rowH + this.detailGap() + CHEST_DETAIL_LINES * Math.ceil(fontPx * DETAIL_LINE_EM);
    const height = Math.max(CHEST_ROWS * this.rowH, bagHeight);
    return { width, height };
  }

  private place(x: number, y: number): void {
    this.chestRects = cellGridRects(x, y, CHEST_COLS, CHEST_CELLS, this.cell, this.rowH, CELL_GAP_PX);
    const bagX = x + CHEST_COLS * this.cell + (CHEST_COLS - 1) * CELL_GAP_PX + this.colGap();
    this.bagRects = cellGridRects(bagX, y, BAG_COLS, BAG_CELLS, this.cell, this.rowH, CELL_GAP_PX);
    this.detail.setPosition(bagX, y + BAG_ROWS * this.rowH + this.detailGap());

    positionCellLabels(this.chestRects, this.chestLabels, this.chestCounts);
    positionCellLabels(this.bagRects, this.bagLabels, this.bagCounts);
    this.draw();
  }

  private draw(): void {
    this.g.clear();
    drawCellGrid(this.g, this.chestRects, this.context.chest, this.chestLabels, this.chestCounts);
    drawCellGrid(this.g, this.bagRects, this.context.bag, this.bagLabels, this.bagCounts);

    const cursorRect = this.cursor < CHEST_CELLS ? this.chestRects[this.cursor] : this.bagRects[this.cursor - CHEST_CELLS];
    this.g.lineStyle(CURSOR_PX, CURSOR_COLOR, 1).strokeRect(cursorRect.x, cursorRect.y, cursorRect.width, cursorRect.height);
    this.detail.setText(this.describe());
  }

  private redraw(): void {
    this.dirty = false;
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) {
      return;
    }
    this.backdrop.clear();
    this.backdrop.fillStyle(BACKDROP_COLOR, BACKDROP_ALPHA).fillRect(0, 0, w, h);

    // Shrinks the font, and every length with it, until the panel fits the screen's height (REQ-79 edge cases).
    const fontPx = chestPageFitFontPx(w, h, CHEST_ROWS, BAG_ROWS);
    const pad = Math.round(fontPx * PAD_EM);
    const maxPanelW = w - GUTTER_PX * 2;
    const innerMaxW = maxPanelW - pad * 2;
    const size = this.measure(innerMaxW, fontPx);

    const panelW = Math.min(maxPanelW, size.width + pad * 2);
    const panelH = size.height + pad * 2;
    const panelX = Math.round((w - panelW) / 2);
    const panelY = Math.round((h - panelH) / 2);

    drawPanel(this.backdrop, panelX, panelY, panelW, panelH);

    this.place(panelX + pad, panelY + pad);
    this.setVisible(true);
  }

  private setVisible(visible: boolean): void {
    this.backdrop.setVisible(visible);
    this.g.setVisible(visible);
    for (const t of [...this.chestLabels, ...this.chestCounts, ...this.bagLabels, ...this.bagCounts, this.detail]) {
      t.setVisible(visible);
    }
  }

  // The block under the bag grid: what the cursor is on and its stats, or "No room" after a move that could not fit anywhere.
  private describe(): string {
    if (this.noRoom) {
      return NO_ROOM_TEXT;
    }
    const fromChest = this.cursor < CHEST_CELLS;
    const grid = fromChest ? this.context.chest : this.context.bag;
    const cell = fromChest ? this.cursor : this.cursor - CHEST_CELLS;
    const stack = grid[cell];
    if (!stack) {
      return EMPTY_CELL_TEXT;
    }
    const stackable = itemTypeOf(stack.item).stackMax > 1;
    const name = stackable ? `${stack.item.name} x${stack.count}` : stack.item.name;
    const stats = itemGearLines(stack.item, this.context.clan).join(", ");
    return stats ? `${name}\n${stats}` : name;
  }

  private colGap(): number {
    return Math.round(this.fontPx * COLUMN_GAP_EM);
  }

  private detailGap(): number {
    return Math.round(this.fontPx * DETAIL_GAP_EM);
  }
}
