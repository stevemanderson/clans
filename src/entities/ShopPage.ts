import Phaser from "phaser";
import type { Clan } from "../config/clans";
import { BAG_CELLS, BAG_COLS, BAG_ROWS, ItemDef } from "../config/items";
import { SHOP_CELLS, SHOP_COLS, SHOP_ROWS } from "../config/shop";
import { CELL_EM, chestPageFontPx, chestPageRows, DETAIL_GAP_EM, GUTTER_PX, PAD_EM, ROW_EM } from "../state/chestLayout";
import { BagStack, itemTypeOf } from "../state/inventory";
import { MenuPresses, nearestInDirection, Point, Rect, stepRow, tabAt } from "../state/menu";
import type { PartyMember } from "../state/party";
import { buyPrice, sellPrice } from "../state/prices";
import { buy, sell, Shop, TradeAmount, TradeResult } from "../state/shop";
import { itemGearLines } from "../state/totals";
import { cellGridRects, CELL_COLOR, CURSOR_COLOR, CURSOR_PX, drawCellGrid, drawOptionHighlight, positionCellLabels } from "./CellGrid";
import { MENU_DEPTH, MENU_TEXT_DEPTH } from "./MenuPage";
import { CSS, FONT_FAMILY, PALETTE } from "../config/theme";
import { drawPanel } from "./drawPanel";

const TEXT_COLOR = CSS.text;
const BACKDROP_COLOR = PALETTE.backdrop;
const BACKDROP_ALPHA = 0.7;
const EMPTY_CELL_TEXT = "Empty cell";

// Layout in units of the font size, as on the chest page, whose size rules this page shares (state/chestLayout.ts).
const COLUMN_GAP_EM = 0.8; // Between the shopkeeper's grid and the bag.
const SUBMENU_PAD_EM = 0.5;
const GRID_ROWS = chestPageRows(SHOP_ROWS, BAG_ROWS);
// The text lines the panel holds besides the grids: the headers above them, with their gap, and three detail lines below.
const TEXT_LINES = 5;
const CELL_GAP_PX = 2;
const MIN_CELL_PX = 16;
const SUBMENU_GAP_PX = 4;

// Where the cursor can stop: every shopkeeper cell, then every bag cell, one gap column to the right (REQ-105).
const BAG_BLOCK_COL = SHOP_COLS + 1;
const CURSOR_POINTS: Point[] = [
  ...Array.from({ length: SHOP_CELLS }, (_, i) => ({ x: i % SHOP_COLS, y: Math.floor(i / SHOP_COLS) })),
  ...Array.from({ length: BAG_CELLS }, (_, i) => ({ x: BAG_BLOCK_COL + (i % BAG_COLS), y: Math.floor(i / BAG_COLS) })),
];

// A submenu option (REQ-106): buy from the shopkeeper's grid, or sell from the bag, one item or the whole stack.
interface ShopOption {
  label: string;
  amount: TradeAmount;
}

// What the shop page reads and changes: the opener's party member (bag and gold), the shop record, and the opener's
// clan for the weapon lines. The scene swaps them when the shop opens, as it does the chest page's context.
export interface ShopContext {
  member: PartyMember | null;
  shop: Shop;
  clan?: Clan;
}

// The shop page (Shop 02, REQ-105, REQ-106): the shopkeeper's grid on the left and the opener's bag on the right, with
// one cursor across both, as on the chest page. A header over each grid names its owner and shows their gold. Confirm on a filled cell opens a
// submenu like the inventory page's: Buy one and Buy stack on the left, Sell one and Sell stack on the right. A refused
// trade changes nothing and shows why on the detail line. Cancel closes the submenu first, then the page.
export class ShopPage {
  // Screen-space objects, for the main camera's ignore list (see AcademyScene).
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly context: ShopContext;
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly shopLabels: Phaser.GameObjects.Text[] = [];
  private readonly shopCounts: Phaser.GameObjects.Text[] = [];
  private readonly bagLabels: Phaser.GameObjects.Text[] = [];
  private readonly bagCounts: Phaser.GameObjects.Text[] = [];
  private readonly goldLine: Phaser.GameObjects.Text;
  private readonly bagHeader: Phaser.GameObjects.Text;
  private readonly detail: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly submenuG: Phaser.GameObjects.Graphics;
  private readonly submenu: Phaser.GameObjects.Text;
  private isOpen = false;
  private cursor = 0;
  private submenuOpen = false;
  private optionRow = 0;
  // The reason the last trade was refused, shown on the detail line until the cursor moves or another trade runs.
  private refusal: TradeResult = null;
  private width = 0;
  private height = 0;
  private dirty = false;
  private fontPx = 12;
  private cell = 0;
  private rowH = 0;
  private shopRects: Rect[] = [];
  private bagRects: Rect[] = [];
  private optionRects: Rect[] = [];

  constructor(scene: Phaser.Scene, context: ShopContext) {
    this.context = context;
    const style = { fontFamily: FONT_FAMILY, color: TEXT_COLOR };
    this.backdrop = scene.add.graphics().setDepth(MENU_DEPTH);
    this.g = scene.add.graphics().setDepth(MENU_TEXT_DEPTH);
    for (let i = 0; i < SHOP_CELLS; i++) {
      this.shopLabels.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1));
      this.shopCounts.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1).setOrigin(1, 1));
    }
    for (let i = 0; i < BAG_CELLS; i++) {
      this.bagLabels.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1));
      this.bagCounts.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1).setOrigin(1, 1));
    }
    this.goldLine = scene.add.text(0, 0, "", style).setColor(CSS.muted).setDepth(MENU_TEXT_DEPTH + 1);
    this.bagHeader = scene.add.text(0, 0, "", style).setColor(CSS.muted).setDepth(MENU_TEXT_DEPTH + 1);
    this.detail = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1);
    // The third line (the price, or why the last trade was refused) is its own text, so a refusal can be in the bad colour.
    this.note = scene.add.text(0, 0, "", style).setColor(CSS.muted).setDepth(MENU_TEXT_DEPTH + 1);
    this.submenuG = scene.add.graphics().setDepth(MENU_TEXT_DEPTH + 2);
    this.submenu = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 3);
    this.objects = [
      this.backdrop,
      this.g,
      ...this.shopLabels,
      ...this.shopCounts,
      ...this.bagLabels,
      ...this.bagCounts,
      this.goldLine,
      this.bagHeader,
      this.detail,
      this.note,
      this.submenuG,
      this.submenu,
    ];
    this.setVisible(false);
  }

  // Opens on the shopkeeper's first cell, with no submenu and no refusal showing.
  openShop(): void {
    this.isOpen = true;
    this.cursor = 0;
    this.submenuOpen = false;
    this.refusal = null;
    this.dirty = true;
    this.setVisible(true);
    // Draw now, not on the next frame, so the page never shows the previous opener's bag for a frame.
    this.redraw();
  }

  closeShop(): void {
    this.isOpen = false;
    this.setVisible(false);
  }

  // Sizes the overlay for the viewport. Called on create and on every resize.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.dirty = true;
  }

  // Applies this frame's keys. Returns true when the page should close: cancel with no submenu open (REQ-106).
  // Redraws only when something changed. Does nothing while the page is closed.
  frame(presses: MenuPresses): boolean {
    if (!this.isOpen) {
      return false;
    }
    let close = false;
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
      this.confirm();
    }
    if (presses.cancel) {
      if (this.submenuOpen) {
        this.submenuOpen = false;
      } else {
        close = true;
      }
    }
    if (presses.up || presses.down || presses.left || presses.right || presses.confirm || presses.cancel || presses.click) {
      this.dirty = true;
    }
    if (this.dirty && !close) {
      this.redraw();
    }
    return close;
  }

  // The stack under the cursor, and whether it is in the shopkeeper's grid.
  private here(cursor: number = this.cursor): { stack: BagStack | null; inShop: boolean; cell: number } {
    const inShop = cursor < SHOP_CELLS;
    const cell = inShop ? cursor : cursor - SHOP_CELLS;
    const grid = inShop ? this.context.shop.stock : (this.context.member?.inventory.bag ?? []);
    return { stack: grid[cell] ?? null, inShop, cell };
  }

  // The submenu's options for the cell under the cursor (REQ-106). "Buy stack" and "Sell stack" only when the stack
  // holds more than one. Empty on an empty cell.
  private optionsHere(): ShopOption[] {
    const { stack, inShop } = this.here();
    if (!stack) {
      return [];
    }
    const verb = inShop ? "Buy" : "Sell";
    const options: ShopOption[] = [{ label: `${verb} one`, amount: "one" }];
    if (stack.count > 1) {
      options.push({ label: `${verb} stack`, amount: "stack" });
    }
    return options;
  }

  private move(dir: Point): void {
    if (this.submenuOpen) {
      if (dir.y !== 0) {
        this.optionRow = stepRow(this.optionRow, this.optionsHere().length, dir.y);
      }
      return;
    }
    this.refusal = null;
    this.cursor = nearestInDirection(this.cursor, CURSOR_POINTS, dir);
  }

  // Confirm on a filled cell opens its submenu. Inside the submenu it runs the option the row is on.
  private confirm(): void {
    if (this.submenuOpen) {
      const option = this.optionsHere()[this.optionRow];
      if (option) {
        this.trade(option.amount);
      }
      return;
    }
    if (this.here().stack) {
      this.openSubmenu();
    }
  }

  // A click on an option runs it. A click on a cell moves the cursor there and opens its submenu when it holds an
  // item, as on the inventory page. Only the keyboard device's frame carries a click.
  private click(x: number, y: number): void {
    if (this.submenuOpen) {
      const row = tabAt(x, y, this.optionRects);
      if (row >= 0) {
        this.optionRow = row;
        const option = this.optionsHere()[row];
        if (option) {
          this.trade(option.amount);
        }
        return;
      }
    }
    const shopCell = tabAt(x, y, this.shopRects);
    const bagCell = tabAt(x, y, this.bagRects);
    const cursor = shopCell >= 0 ? shopCell : bagCell >= 0 ? SHOP_CELLS + bagCell : -1;
    if (cursor < 0) {
      return;
    }
    this.cursor = cursor;
    this.refusal = null;
    if (this.here().stack) {
      this.openSubmenu();
    } else {
      this.submenuOpen = false;
    }
  }

  private openSubmenu(): void {
    this.submenuOpen = true;
    this.optionRow = 0;
    this.refusal = null;
  }

  // Runs a buy or a sell on the cell under the cursor (REQ-106), then closes the submenu. A refusal stays on the
  // detail line. The cursor stays on the cell, even when the trade empties it (Shop 02 edge cases).
  private trade(amount: TradeAmount): void {
    const member = this.context.member;
    if (member) {
      const { inShop, cell } = this.here();
      this.refusal = inShop ? buy(member, this.context.shop, cell, amount) : sell(member, this.context.shop, cell, amount);
    }
    this.submenuOpen = false;
  }

  private measure(maxWidth: number, fontPx: number): { width: number; height: number } {
    this.fontPx = fontPx;
    this.rowH = Math.round(fontPx * ROW_EM);
    const totalCols = SHOP_COLS + BAG_COLS;
    const roomForCells = maxWidth - this.colGap() - (SHOP_COLS - 1) * CELL_GAP_PX - (BAG_COLS - 1) * CELL_GAP_PX;
    this.cell = Math.max(MIN_CELL_PX, Math.min(Math.round(fontPx * CELL_EM), Math.floor(roomForCells / totalCols)));

    for (const t of [...this.shopLabels, ...this.shopCounts, ...this.bagLabels, ...this.bagCounts, this.submenu]) {
      t.setFontSize(fontPx);
    }
    this.goldLine.setFontSize(fontPx).setText(this.shopHeaderText());
    this.bagHeader.setFontSize(fontPx).setText(this.bagHeaderText());
    this.setDetail(fontPx);

    const shopW = SHOP_COLS * this.cell + (SHOP_COLS - 1) * CELL_GAP_PX;
    const bagW = BAG_COLS * this.cell + (BAG_COLS - 1) * CELL_GAP_PX;
    const width = shopW + this.colGap() + bagW;
    const height = this.goldLine.height + this.detailGap() + GRID_ROWS * this.rowH + this.detailGap() + this.detail.height + this.note.height;
    return { width, height };
  }

  private place(x: number, y: number): void {
    this.goldLine.setPosition(x, y);
    this.bagHeader.setPosition(x + SHOP_COLS * this.cell + (SHOP_COLS - 1) * CELL_GAP_PX + this.colGap(), y);
    const gridY = y + this.goldLine.height + this.detailGap();
    this.shopRects = cellGridRects(x, gridY, SHOP_COLS, SHOP_CELLS, this.cell, this.rowH, CELL_GAP_PX);
    const bagX = x + SHOP_COLS * this.cell + (SHOP_COLS - 1) * CELL_GAP_PX + this.colGap();
    this.bagRects = cellGridRects(bagX, gridY, BAG_COLS, BAG_CELLS, this.cell, this.rowH, CELL_GAP_PX);
    this.detail.setPosition(x, gridY + GRID_ROWS * this.rowH + this.detailGap());
    this.note.setPosition(x, this.detail.y + this.detail.height);

    positionCellLabels(this.shopRects, this.shopLabels, this.shopCounts);
    positionCellLabels(this.bagRects, this.bagLabels, this.bagCounts);
    this.draw();
  }

  private draw(): void {
    this.g.clear();
    drawCellGrid(this.g, this.shopRects, this.context.shop.stock, this.shopLabels, this.shopCounts);
    drawCellGrid(this.g, this.bagRects, this.context.member?.inventory.bag ?? [], this.bagLabels, this.bagCounts);

    const cursorRect = this.cursor < SHOP_CELLS ? this.shopRects[this.cursor] : this.bagRects[this.cursor - SHOP_CELLS];
    this.g.lineStyle(CURSOR_PX, CURSOR_COLOR, 1).strokeRect(cursorRect.x, cursorRect.y, cursorRect.width, cursorRect.height);
    this.goldLine.setText(this.shopHeaderText());
    this.bagHeader.setText(this.bagHeaderText());
    this.setDetail();

    this.optionRects = [];
    this.submenuG.clear();
    const shown = this.submenuOpen && this.here().stack !== null;
    if (shown) {
      this.drawSubmenu(cursorRect);
    }
    this.submenuG.setVisible(shown);
    this.submenu.setVisible(shown);
  }

  // The submenu sits to the right of the cell, or to its left when that would run off the screen (the bag's right
  // edge). Each option is a row, and the picked row is marked.
  private drawSubmenu(anchor: Rect): void {
    const options = this.optionsHere();
    this.submenu.setText(options.map((o) => o.label).join("\n"));

    const pad = Math.round(this.fontPx * SUBMENU_PAD_EM);
    const boxW = this.submenu.width + pad * 2;
    const boxH = this.submenu.height + pad * 2;
    const rightX = anchor.x + anchor.width + SUBMENU_GAP_PX;
    const boxX = rightX + boxW <= this.width - GUTTER_PX ? rightX : anchor.x - SUBMENU_GAP_PX - boxW;
    const boxY = anchor.y;
    this.submenuG.fillStyle(CELL_COLOR, 1).fillRect(boxX, boxY, boxW, boxH);
    this.submenuG.lineStyle(CURSOR_PX, CURSOR_COLOR, 1).strokeRect(boxX, boxY, boxW, boxH);
    this.submenu.setPosition(boxX + pad, boxY + pad);

    const lineH = this.submenu.height / options.length;
    this.optionRects = options.map((_, i) => ({ x: boxX, y: boxY + pad + i * lineH, width: boxW, height: lineH }));
    if (this.optionRects[this.optionRow]) {
      drawOptionHighlight(this.submenuG, this.optionRects[this.optionRow]);
    }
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

    // Shrinks the font, and every length with it, until the panel fits the screen's height, as the chest page does.
    const fontPx = chestPageFontPx(w, h, GRID_ROWS, TEXT_LINES);
    const pad = Math.round(fontPx * PAD_EM);
    const maxPanelW = w - GUTTER_PX * 2;
    const size = this.measure(maxPanelW - pad * 2, fontPx);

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
    for (const t of [...this.shopLabels, ...this.shopCounts, ...this.bagLabels, ...this.bagCounts, this.goldLine, this.bagHeader, this.detail, this.note]) {
      t.setVisible(visible);
    }
    if (!visible) {
      this.submenuG.setVisible(false);
      this.submenu.setVisible(false);
    }
  }

  // The headers above the grids: each names whose items are below it and shows that side's gold, so the shopkeeper's
  // stock and gold are over the left grid and the player's bag and gold over the right (REQ-105).
  private shopHeaderText(): string {
    return `SHOPKEEPER - ${this.context.shop.gold} gold`;
  }

  private bagHeaderText(): string {
    return `YOUR BAG - ${this.context.member?.gold ?? 0} gold`;
  }

  // The three lines under the grids (REQ-105): the item's name, its attributes, and its price, or the reason the last
  // trade was refused (REQ-106). Always three lines, so the height measured at layout holds.
  private detailText(): string {
    const { stack, inShop } = this.here();
    const last = this.refusal ?? (stack ? priceText(stack.item, inShop, stack.count > 1) : "");
    if (!stack) {
      return `${EMPTY_CELL_TEXT}\n\n${last}`;
    }
    const stackable = itemTypeOf(stack.item).stackMax > 1;
    const name = stackable ? `${stack.item.name} x${stack.count}` : stack.item.name;
    return `${name}\n${itemGearLines(stack.item, this.context.clan).join(", ")}\n${last}`;
  }

  // The detail's first two lines (the item's name and attributes) in one text, and the third (its price, or why the last trade was refused) in
  // another under it. A refusal is in the bad colour, and its words say what went wrong, so the colour is not the only sign (UI theme 02, REQ-3).
  private setDetail(fontPx?: number): void {
    const [name = "", attributes = "", note = ""] = this.detailText().split("\n");
    if (fontPx !== undefined) {
      this.detail.setFontSize(fontPx);
      this.note.setFontSize(fontPx);
    }
    this.detail.setText(`${name}\n${attributes}`);
    this.note.setColor(this.refusal ? CSS.bad : CSS.muted).setText(note);
    this.note.setPosition(this.detail.x, this.detail.y + this.detail.height);
  }

  private colGap(): number {
    return Math.round(this.fontPx * COLUMN_GAP_EM);
  }

  private detailGap(): number {
    return Math.round(this.fontPx * DETAIL_GAP_EM);
  }
}

// "Costs 20" in the shopkeeper's grid, "Sells for 10" in the bag (REQ-105). A stack gives the price of one.
function priceText(item: ItemDef, inShop: boolean, each: boolean): string {
  const text = inShop ? `Costs ${buyPrice(item)}` : `Sells for ${sellPrice(item)}`;
  return `${text} gold${each ? " each" : ""}`;
}
