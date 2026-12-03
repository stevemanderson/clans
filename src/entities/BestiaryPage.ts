import Phaser from "phaser";
import { ENEMY_TYPES } from "../config/enemy-types";
import { bestiaryRows } from "../state/enemy-types";
import { MenuContext, MenuPage, MenuSize, PageScroller } from "./MenuPage";
import { RowList } from "./RowList";

// The bestiary tab (PRD 12, REQ-39). Lists each enemy type with its name, Max HP, contact damage, speed (roam and chase)
// and weapon (Status effects 02, REQ-119).
// A type the group has not defeated yet shows "???" in their place (PRD 12b, REQ-100).
// Read-only: the page draws from the enemy type table and the seen record, and takes no input. Every input does nothing
// here, so cancel closes the menu.
export class BestiaryPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly rows: RowList;
  private readonly context: MenuContext;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    // Room for every type's rows (a name, its stats, its abilities and a rule).
    this.rows = new RowList(scene, ENEMY_TYPES.length * 14);
    this.objects = this.rows.objects;
  }

  // The page is rows, which the menu scrolls when they are taller than the panel. It has no cursor, so up and down scroll.
  get scroller(): PageScroller {
    return this.rows;
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    // Built on each measure, so a type seen since the menu last opened shows (the menu measures again on open).
    return this.rows.set(bestiaryRows(ENEMY_TYPES, this.context.seen), -1, maxWidth, fontPx);
  }

  place(x: number, y: number): void {
    this.rows.place(x, y);
  }

  setVisible(visible: boolean): void {
    this.rows.setVisible(visible);
  }

  up(): void {}

  down(): void {}

  left(): void {}

  right(): void {}

  confirm(): void {}

  cancel(): boolean {
    return false;
  }
}
