import Phaser from "phaser";
import { EQUIPMENT_SLOTS } from "../config/equipment";
import { BAG_CELLS, BAG_COLS, BAG_ROWS, ITEM_OPTION_LABELS, ItemDef, ItemOption } from "../config/items";
import { itemGearLines } from "../state/totals";
import { equipFromBag, itemTypeOf, unequipSlot } from "../state/inventory";
import { sellPrice } from "../state/prices";
import { nearestInDirection, Point, Rect, stepRow, tabAt } from "../state/menu";
import { cellGridRects, CURSOR_COLOR, CURSOR_PX, drawCellGrid, drawOptionHighlight, positionCellLabels } from "./CellGrid";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";
import { CHAR_WIDTH_EM, CSS, FONT_FAMILY, PALETTE } from "../config/theme";

const TEXT_COLOR = CSS.text;
const CELL_COLOR = PALETTE.backdrop;
const FILLED_COLOR = 0x1d2540;
const EDGE_COLOR = PALETTE.edge;
const EMPTY_CELL_TEXT = "Empty bag cell";
const EMPTY_SLOT_TEXT = "empty";
const NO_OPTIONS_TEXT = "No options yet";

// Layout in units of the menu's font size, so the page scales with the text (PRD 10, text size).
const CHAR_EM = CHAR_WIDTH_EM + 0.02; // Width of one character with a margin, in font sizes.
const CELL_EM = 2.2; // The widest a bag cell gets.
const ROW_EM = 2.8; // The height of one row of the bag, and of the slot boxes.
const COLUMN_GAP_EM = 0.8; // Between the bag and the whelp's slots.
const DETAIL_GAP_EM = 0.5; // Above the line that describes the cursor.
const SUBMENU_PAD_EM = 0.5;
const HAND_PAD_PX = 8;
const CELL_GAP_PX = 2;
const MIN_CELL_PX = 16;
const SUBMENU_GAP_PX = 4;

// Where the cursor can stop, on a logical grid (PRD 16, REQ-60). Bag cells sit at (column, row). Each equipment slot sits at its
// centre, one gap column past the bag, so the cursor moves straight across from the bag to the whelp.
const SLOT_BLOCK_COL = BAG_COLS + 1;
const CURSOR_POINTS: Point[] = [
  ...Array.from({ length: BAG_CELLS }, (_, i) => ({ x: i % BAG_COLS, y: Math.floor(i / BAG_COLS) })),
  ...EQUIPMENT_SLOTS.map((slot) => ({ x: SLOT_BLOCK_COL - 0.5 + slot.col + slot.span / 2, y: slot.row })),
];

// The options an item's type offers (REQ-56).
function optionsOf(item: ItemDef): readonly ItemOption[] {
  return itemTypeOf(item).options;
}

// The inventory tab (PRD 09, PRD 16). The bag is a 6 by 6 grid on the left, and the whelp's five equipment slots on the right.
// The cursor moves over the bag and the slots with the arrows, the stick or the mouse. Confirm, or a click, on a bag item opens
// its submenu, which lists the item type's options (REQ-58). Cancel closes the submenu first, and only then the menu (REQ-60).
// Equip moves the item into its slot. Confirm on a worn item opens a submenu with Unequip, which puts it back in the bag.
export class InventoryPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly context: MenuContext;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly cellLabels: Phaser.GameObjects.Text[] = [];
  private readonly cellCounts: Phaser.GameObjects.Text[] = [];
  private readonly slotLabels: Phaser.GameObjects.Text[] = [];
  private readonly detail: Phaser.GameObjects.Text;
  // The submenu has its own box and text, drawn above the grid, its cell labels and the slots.
  private readonly submenuG: Phaser.GameObjects.Graphics;
  private readonly submenu: Phaser.GameObjects.Text;
  // Whether this page is the one on show. Its objects are hidden otherwise.
  private shown = false;
  // Whether the submenu is drawn this frame: it is open, and its cell holds an item.
  private submenuShown = false;
  // Where the cursor is, in CURSOR_POINTS: a bag cell first, then the slots.
  private cursor = 0;
  private submenuOpen = false;
  private optionRow = 0;
  // Layout in screen pixels, set by measure and place.
  private fontPx = 12;
  private cell = 0;
  private rowH = 0;
  private handW = 0;
  private cellRects: Rect[] = [];
  private slotRects: Rect[] = [];
  private optionRects: Rect[] = [];

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    const style = { fontFamily: FONT_FAMILY, color: TEXT_COLOR };
    this.g = scene.add.graphics().setDepth(MENU_TEXT_DEPTH);
    for (let i = 0; i < BAG_CELLS; i++) {
      this.cellLabels.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1));
      this.cellCounts.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1).setOrigin(1, 1));
    }
    for (let i = 0; i < EQUIPMENT_SLOTS.length; i++) {
      this.slotLabels.push(scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 1));
    }
    this.detail = scene.add.text(0, 0, "", style).setColor(CSS.muted).setDepth(MENU_TEXT_DEPTH + 1);
    this.submenuG = scene.add.graphics().setDepth(MENU_TEXT_DEPTH + 2);
    this.submenu = scene.add.text(0, 0, "", style).setDepth(MENU_TEXT_DEPTH + 3);
    this.objects = [this.g, ...this.cellLabels, ...this.cellCounts, ...this.slotLabels, this.detail, this.submenuG, this.submenu];
    this.setVisible(false);
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    this.fontPx = fontPx;
    this.rowH = Math.round(fontPx * ROW_EM);
    // A slot box is as wide as its longest name, so the names fit at the menu's text size.
    const longest = Math.max(...EQUIPMENT_SLOTS.map((slot) => slot.name.length));
    this.handW = Math.ceil(longest * fontPx * CHAR_EM) + HAND_PAD_PX;
    const blockW = 2 * this.handW;
    const roomForBag = maxWidth - blockW - this.colGap() - (BAG_COLS - 1) * CELL_GAP_PX;
    this.cell = Math.max(MIN_CELL_PX, Math.min(Math.round(fontPx * CELL_EM), Math.floor(roomForBag / BAG_COLS)));
    // The slot boxes take all the width the bag leaves, so they fill the right side of the page.
    const bagWidth = BAG_COLS * this.cell + (BAG_COLS - 1) * CELL_GAP_PX;
    this.handW = Math.max(this.handW, Math.floor((maxWidth - bagWidth - this.colGap()) / 2));

    for (const t of [...this.cellLabels, ...this.cellCounts, ...this.slotLabels, this.submenu]) {
      t.setFontSize(fontPx);
    }
    this.detail.setFontSize(fontPx).setText(this.detailText());

    const bagW = BAG_COLS * this.cell + (BAG_COLS - 1) * CELL_GAP_PX;
    const width = bagW + this.colGap() + 2 * this.handW;
    const height = BAG_ROWS * this.rowH + this.detailGap() + this.detail.height;
    return { width, height };
  }

  place(x: number, y: number): void {
    this.cellRects = cellGridRects(x, y, BAG_COLS, BAG_CELLS, this.cell, this.rowH, CELL_GAP_PX);
    const blockX = x + BAG_COLS * this.cell + (BAG_COLS - 1) * CELL_GAP_PX + this.colGap();
    this.slotRects = EQUIPMENT_SLOTS.map((slot) => ({
      x: blockX + slot.col * this.handW,
      y: y + slot.row * this.rowH,
      width: slot.span * this.handW,
      height: this.rowH - CELL_GAP_PX,
    }));
    this.detail.setPosition(x, y + BAG_ROWS * this.rowH + this.detailGap());

    positionCellLabels(this.cellRects, this.cellLabels, this.cellCounts);
    this.slotRects.forEach((r, k) => this.slotLabels[k].setPosition(r.x + 4, r.y + 2));
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    // Leaving the page closes its submenu, so coming back starts with the grid (REQ-60).
    if (!visible) {
      this.submenuOpen = false;
    }
    this.applyVisibility();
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

  // Confirm on a bag item opens its submenu, even when the item has no options, so the submenu can say so (REQ-56, REQ-58).
  // Confirm on an empty cell or a slot does nothing. Inside the submenu it runs the option the row is on.
  confirm(): void {
    if (this.submenuOpen) {
      const option = this.optionsHere()[this.optionRow];
      if (option) {
        this.run(option);
      }
      return;
    }
    if (this.bagStackAt(this.cursor) || this.slotItemAt(this.cursor)) {
      this.openSubmenu();
    }
  }

  // Cancel closes an open submenu and changes nothing else (REQ-60). With no submenu open it is not used, so the menu closes.
  cancel(): boolean {
    if (!this.submenuOpen) {
      return false;
    }
    this.submenuOpen = false;
    return true;
  }

  // A click on an option runs it. A click on a bag cell moves the cursor there and opens its submenu when it holds an item.
  // A click on a slot moves the cursor there (REQ-58 mouse).
  click(x: number, y: number): boolean {
    if (this.submenuOpen) {
      const row = tabAt(x, y, this.optionRects);
      if (row >= 0) {
        this.optionRow = row;
        const option = this.optionsHere()[row];
        if (option) {
          this.run(option);
        }
        return true;
      }
    }
    const cell = tabAt(x, y, this.cellRects);
    if (cell >= 0) {
      this.cursor = cell;
      if (this.bagStackAt(cell)) {
        this.openSubmenu();
      } else {
        this.submenuOpen = false;
      }
      return true;
    }
    const slot = tabAt(x, y, this.slotRects);
    if (slot >= 0) {
      this.cursor = BAG_CELLS + slot;
      if (this.slotItemAt(this.cursor)) {
        this.openSubmenu();
      } else {
        this.submenuOpen = false;
      }
      return true;
    }
    return false;
  }

  private move(dir: Point): void {
    if (this.submenuOpen) {
      if (dir.y !== 0) {
        this.optionRow = stepRow(this.optionRow, this.optionsHere().length, dir.y);
      }
      return;
    }
    this.cursor = nearestInDirection(this.cursor, CURSOR_POINTS, dir);
  }

  private openSubmenu(): void {
    this.submenuOpen = true;
    this.optionRow = 0;
  }

  // Runs one submenu option. Equip moves the item into its slot and sends any displaced item to the bag (REQ-59).
  private run(option: ItemOption): void {
    if (option === "equip") {
      equipFromBag(this.context.inventory, this.cursor);
    } else if (option === "unequip") {
      unequipSlot(this.context.inventory, EQUIPMENT_SLOTS[this.cursor - BAG_CELLS].id);
    }
    this.submenuOpen = false;
  }

  private bagStackAt(cell: number): boolean {
    return cell < BAG_CELLS && this.context.inventory.bag[cell] !== null;
  }

  // The options of the item under the cursor. Empty when the cursor is not on a bag item.
  private optionsHere(): readonly ItemOption[] {
    if (this.cursor >= BAG_CELLS) {
      // Only while the bag has a free cell to take the item, so the option never does nothing.
      return this.slotItemAt(this.cursor) && this.context.inventory.bag.includes(null) ? ["unequip"] : [];
    }
    const stack = this.context.inventory.bag[this.cursor];
    return stack ? optionsOf(stack.item) : [];
  }

  // The item worn in the slot the cursor is on, or null when the cursor is not on a slot or the slot is empty.
  private slotItemAt(cursor: number): ItemDef | null {
    return cursor >= BAG_CELLS ? this.context.inventory.equipped[EQUIPMENT_SLOTS[cursor - BAG_CELLS].id] : null;
  }

  // Draws the grid, the slots, the cursor, the submenu and the detail line for the current state.
  private draw(): void {
    const inv = this.context.inventory;
    const g = this.g;
    g.clear();

    drawCellGrid(g, this.cellRects, inv.bag, this.cellLabels, this.cellCounts);

    this.slotRects.forEach((r, k) => {
      const slot = EQUIPMENT_SLOTS[k];
      const item = inv.equipped[slot.id];
      g.fillStyle(item ? FILLED_COLOR : CELL_COLOR, 1).fillRect(r.x, r.y, r.width, r.height);
      g.lineStyle(1, EDGE_COLOR, 1).strokeRect(r.x, r.y, r.width, r.height);
      this.slotLabels[k].setText(`${slot.name}\n${item ? item.name : EMPTY_SLOT_TEXT}`);
    });

    const cursorRect = this.cursor < BAG_CELLS ? this.cellRects[this.cursor] : this.slotRects[this.cursor - BAG_CELLS];
    g.lineStyle(CURSOR_PX, CURSOR_COLOR, 1).strokeRect(cursorRect.x, cursorRect.y, cursorRect.width, cursorRect.height);

    this.optionRects = [];
    this.submenuG.clear();
    this.submenuShown = this.submenuOpen && (this.bagStackAt(this.cursor) || this.slotItemAt(this.cursor) !== null);
    if (this.submenuShown) {
      this.drawSubmenu(cursorRect);
    }
    this.detail.setText(this.detailText());
    this.applyVisibility();
  }

  // The submenu sits to the right of the item's cell. Each option is a row, and the picked row is marked.
  private drawSubmenu(anchor: Rect): void {
    const options = this.optionsHere();
    // The item's gear lines (Attack, Range) come first. They are shown, not picked, so they take no cursor mark (PRD 17, REQ-71).
    const item = this.cursor < BAG_CELLS ? (this.context.inventory.bag[this.cursor]?.item ?? null) : this.slotItemAt(this.cursor);
    const gear = item ? itemGearLines(item, this.context.clan) : [];
    const optionLines = options.length ? options.map((o) => ITEM_OPTION_LABELS[o]) : [NO_OPTIONS_TEXT];
    const lines = [...gear, ...optionLines];
    this.submenu.setText(lines.join("\n"));

    const pad = Math.round(this.fontPx * SUBMENU_PAD_EM);
    const boxW = this.submenu.width + pad * 2;
    // To the right of the cell, or to its left when that would pass the slot boxes' right edge (the slots fill the page's right side).
    const rightEdge = Math.max(...this.slotRects.map((r) => r.x + r.width));
    const rightX = anchor.x + anchor.width + SUBMENU_GAP_PX;
    const boxX = rightX + boxW <= rightEdge ? rightX : anchor.x - SUBMENU_GAP_PX - boxW;
    const boxY = anchor.y;
    const boxH = this.submenu.height + pad * 2;
    this.submenuG.fillStyle(CELL_COLOR, 1).fillRect(boxX, boxY, boxW, boxH);
    this.submenuG.lineStyle(CURSOR_PX, CURSOR_COLOR, 1).strokeRect(boxX, boxY, boxW, boxH);
    this.submenu.setPosition(boxX + pad, boxY + pad);

    const lineH = this.submenu.height / lines.length;
    this.optionRects = options.map((_, i) => ({ x: boxX, y: boxY + pad + (gear.length + i) * lineH, width: boxW, height: lineH }));
    if (this.optionRects[this.optionRow]) {
      drawOptionHighlight(this.submenuG, this.optionRects[this.optionRow]);
    }
  }

  private applyVisibility(): void {
    this.g.setVisible(this.shown);
    for (const t of [...this.cellLabels, ...this.cellCounts, ...this.slotLabels, this.detail]) {
      t.setVisible(this.shown);
    }
    this.submenuG.setVisible(this.shown && this.submenuShown);
    this.submenu.setVisible(this.shown && this.submenuShown);
  }

  // The four lines under the grid: what the cursor is on, its stats (Attack, Range, Defence...), its sell price (Shop 01,
  // REQ-102), then the opener's gold (REQ-103). Always four lines, so the height measured at layout holds.
  private detailText(): string {
    return `${this.describe()}\n${this.statsLine()}\n${this.sellLine()}\nGold: ${this.context.gold}`;
  }

  // The stats of the item under the cursor, in the bag or worn, or a blank line when there is none.
  private statsLine(): string {
    const item = this.cursor < BAG_CELLS ? (this.context.inventory.bag[this.cursor]?.item ?? null) : this.slotItemAt(this.cursor);
    return item ? itemGearLines(item, this.context.clan).join(", ") : "";
  }

  // What the cursor is on.
  private describe(): string {
    const inv = this.context.inventory;
    if (this.cursor < BAG_CELLS) {
      const stack = inv.bag[this.cursor];
      if (!stack) {
        return EMPTY_CELL_TEXT;
      }
      const stackable = itemTypeOf(stack.item).stackMax > 1;
      return stackable ? `${stack.item.name} x${stack.count}` : stack.item.name;
    }
    const slot = EQUIPMENT_SLOTS[this.cursor - BAG_CELLS];
    const item = inv.equipped[slot.id];
    return `${slot.name}: ${item ? item.name : EMPTY_SLOT_TEXT}`;
  }

  // The sell price of the item under the cursor, or a blank line when there is none. A stack gives the price of one.
  private sellLine(): string {
    const inv = this.context.inventory;
    if (this.cursor < BAG_CELLS) {
      const stack = inv.bag[this.cursor];
      return stack ? sellText(stack.item, itemTypeOf(stack.item).stackMax > 1) : "";
    }
    const item = inv.equipped[EQUIPMENT_SLOTS[this.cursor - BAG_CELLS].id];
    return item ? sellText(item, false) : "";
  }

  private colGap(): number {
    return Math.round(this.fontPx * COLUMN_GAP_EM);
  }

  private detailGap(): number {
    return Math.round(this.fontPx * DETAIL_GAP_EM);
  }
}

// "Sells for 5 gold", or "Sells for 1 gold each" for a stack.
function sellText(item: ItemDef, each: boolean): string {
  return `Sells for ${sellPrice(item)} gold${each ? " each" : ""}`;
}
