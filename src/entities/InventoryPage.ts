import Phaser from "phaser";
import { EQUIPMENT_SLOTS } from "../config/equipment";
import { gearLayers, wornWith } from "../state/gear";
import { CELL_GAP_PX, dollLayout } from "../state/paperDoll";
import { drawWhelpPreview } from "./WhelpPreview";
import { BAG_CELLS, BAG_COLS, BAG_ROWS, ITEM_OPTION_LABELS, ItemDef, ItemOption } from "../config/items";
import { itemGearLines } from "../state/totals";
import { equipFromBag, isEquipable, itemTypeOf, unequipSlot } from "../state/inventory";
import { sellPrice } from "../state/prices";
import { nearestInDirection, Point, Rect, stepRow, tabAt } from "../state/menu";
import { cellGridRects, CURSOR_COLOR, CURSOR_PX, drawCellGrid, drawOptionHighlight, positionCellLabels } from "./CellGrid";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";
import { CSS, FONT_FAMILY, PALETTE } from "../config/theme";

const TEXT_COLOR = CSS.text;
const CELL_COLOR = PALETTE.backdrop;
const FILLED_COLOR = 0x1d2540;
const EDGE_COLOR = PALETTE.edge;
const EMPTY_CELL_TEXT = "Empty bag cell";
const EMPTY_SLOT_TEXT = "empty";
const NO_OPTIONS_TEXT = "No options yet";

const DETAIL_GAP_EM = 0.5; // Above the line that describes the cursor.
const SUBMENU_PAD_EM = 0.5;
const SUBMENU_GAP_PX = 4;

// Where the cursor can stop, on a logical grid (PRD 16, REQ-60). Bag cells sit at (column, row). Each equipment slot sits at its
// centre, a few columns past the bag, so the cursor moves straight across from the bag to the whelp. Head sits above the whelp and the
// hands either side of it, so the cursor moves among them by position.
const SLOT_BLOCK_COL = BAG_COLS + 2.5;
const CURSOR_POINTS: Point[] = [
  ...Array.from({ length: BAG_CELLS }, (_, i) => ({ x: i % BAG_COLS, y: Math.floor(i / BAG_COLS) })),
  ...EQUIPMENT_SLOTS.map((slot) => ({ x: SLOT_BLOCK_COL - 0.5 + slot.col + slot.span / 2, y: slot.row })),
];

// The options an item's type offers (REQ-56).
function optionsOf(item: ItemDef): readonly ItemOption[] {
  return itemTypeOf(item).options;
}

// The inventory tab (PRD 09, PRD 16). The bag is a 6 by 6 grid on the left, and on the right the whelp's preview with its equipment slots
// arranged around it (Inventory preview): head above, the hands either side, chest, legs and feet below. The preview shows the whelp in what it
// wears, and the bag item under the cursor as if it were worn, without equipping it.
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
  private layout = dollLayout(0, 12, BAG_COLS, BAG_ROWS, EQUIPMENT_SLOTS);
  private cell = 0;
  private rowH = 0;
  private previewRect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  // The bag cell or slot the mouse last pointed at, so a pointer resting in one cell does not take the cursor back from the keys.
  private hoverAt = -1;
  // True while the mouse has left every cell and slot, so the preview shows what is really worn until the cursor or the mouse is on an item again.
  private pointerAway = false;
  // The level the preview was last drawn at, so a stage change while the menu is open redraws it (REQ-PREVIEW-5).
  private drawnLevel = -1;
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
    const doll = dollLayout(maxWidth, fontPx, BAG_COLS, BAG_ROWS, EQUIPMENT_SLOTS);
    this.layout = doll;
    this.cell = doll.cell;
    this.rowH = doll.rowH;

    // Only the detail line's size counts here. The menu tries one font size after another until the page fits, and re-rendering every label
    // for each try made the cursor lag, so the labels take the size in place(), once it is settled.
    this.detail.setFontSize(fontPx).setText(this.detailText());

    return { width: doll.width, height: doll.height + this.detailGap() + this.detail.height };
  }

  place(x: number, y: number): void {
    for (const t of [...this.cellLabels, ...this.cellCounts, ...this.slotLabels, this.submenu]) {
      t.setFontSize(this.fontPx);
    }
    const doll = this.layout;
    this.cellRects = cellGridRects(x, y, BAG_COLS, BAG_CELLS, this.cell, this.rowH, CELL_GAP_PX);
    const at = (r: Rect): Rect => ({ x: x + r.x, y: y + r.y, width: r.width, height: r.height });
    this.slotRects = doll.slots.map(at);
    this.previewRect = at(doll.preview);
    this.detail.setPosition(x, y + doll.height + this.detailGap());

    positionCellLabels(this.cellRects, this.cellLabels, this.cellCounts);
    this.slotRects.forEach((r, k) => this.slotLabels[k].setPosition(r.x + 4, r.y + 2));
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    // Leaving the page closes its submenu, so coming back starts with the grid (REQ-60).
    if (!visible) {
      this.submenuOpen = false;
      this.hoverAt = -1;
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
    this.pointerAway = false;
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

  // The mouse over a bag cell or a slot puts the cursor there, which shows a bag item on the preview (Inventory preview, REQ-PREVIEW-9). It never opens a
  // submenu or acts. Only a move to another cell counts, and an open submenu is left alone.
  hover(x: number, y: number): boolean {
    if (this.submenuOpen) {
      return false;
    }
    const cell = tabAt(x, y, this.cellRects);
    const slot = cell >= 0 ? -1 : tabAt(x, y, this.slotRects);
    const at = cell >= 0 ? cell : slot >= 0 ? BAG_CELLS + slot : -1;
    if (at === this.hoverAt) {
      return false;
    }
    this.hoverAt = at;
    if (at < 0) {
      this.pointerAway = true;
      return true;
    }
    const wasAway = this.pointerAway;
    this.pointerAway = false;
    if (at === this.cursor) {
      return wasAway;
    }
    this.cursor = at;
    return true;
  }

  // Called every frame the page is current: redraws when the whelp's level, and so maybe its stage, changed under the open menu (REQ-PREVIEW-5).
  frame(): boolean {
    return this.context.stats.level !== this.drawnLevel;
  }

  private move(dir: Point): void {
    this.pointerAway = false;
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

    this.drawPreview(g);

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

  // The framed preview of the whelp in what it wears. With the cursor on an equipable bag item, that item is shown worn in place of what holds
  // its slots, and nothing is equipped (REQ-PREVIEW-9). Anything else, an item that cannot be worn included, shows what is really worn.
  private drawPreview(g: Phaser.GameObjects.Graphics): void {
    const inv = this.context.inventory;
    this.drawnLevel = this.context.stats.level;
    const pointed = this.cursor < BAG_CELLS && !this.pointerAway ? (inv.bag[this.cursor]?.item ?? null) : null;
    const worn = pointed && isEquipable(pointed) ? wornWith(inv.equipped, pointed) : inv.equipped;
    const r = this.previewRect;
    const side = Math.min(r.width, r.height);
    const ctx = this.context;
    drawWhelpPreview(
      g,
      Math.round(r.x + (r.width - side) / 2),
      Math.round(r.y + (r.height - side) / 2),
      side,
      { clanId: ctx.clan.id, sex: ctx.sex, level: ctx.stats.level, outline: ctx.outline },
      gearLayers(worn),
    );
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

  private detailGap(): number {
    return Math.round(this.fontPx * DETAIL_GAP_EM);
  }
}

// "Sells for 5 gold", or "Sells for 1 gold each" for a stack.
function sellText(item: ItemDef, each: boolean): string {
  return `Sells for ${sellPrice(item)} gold${each ? " each" : ""}`;
}
