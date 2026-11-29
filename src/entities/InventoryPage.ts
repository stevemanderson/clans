import Phaser from "phaser";
import { inventoryLines } from "../state/inventory";
import { stepRow } from "../state/menu";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";

const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";
// Marks the picked row. Empty-state text has no row to pick, so it is left unmarked.
const CURSOR_MARK = "> ";
const NO_CURSOR_MARK = "  ";

// The inventory tab (PRD 09 REQ-26/27, moved onto a tab by PRD 10 REQ-31).
// Lists each item with its count, or "No items yet". Up and down pick a row; confirm and cancel do nothing here yet.
export class InventoryPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly text: Phaser.GameObjects.Text;
  private readonly context: MenuContext;
  private row = 0;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.text = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.objects = [this.text];
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    const inventory = this.context.inventory;
    const rows = inventoryLines(inventory);
    const lines =
      inventory.length === 0 ? rows : rows.map((line, i) => (i === this.row ? CURSOR_MARK : NO_CURSOR_MARK) + line);
    // Rows wrap inside the panel, so a long item name never runs past the panel edge.
    this.text.setFontSize(fontPx).setWordWrapWidth(maxWidth).setText(lines.join("\n"));
    return { width: this.text.width, height: this.text.height };
  }

  place(x: number, y: number): void {
    this.text.setPosition(x, y);
  }

  setVisible(visible: boolean): void {
    this.text.setVisible(visible);
  }

  up(): void {
    this.row = stepRow(this.row, this.context.inventory.length, -1);
  }

  down(): void {
    this.row = stepRow(this.row, this.context.inventory.length, 1);
  }

  confirm(): void {}

  cancel(): void {}
}
