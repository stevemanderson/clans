import Phaser from "phaser";
import { ENEMY_TYPES } from "../config/enemy-types";
import { bestiaryLines } from "../state/enemy-types";
import { MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";
import { CSS, FONT_FAMILY } from "../config/theme";

const TEXT_COLOR = CSS.text;

// The bestiary tab (PRD 12, REQ-39). Lists each enemy type with its name, Max HP, contact damage, speed (roam and chase)
// and weapon (Status effects 02, REQ-119).
// A type the group has not defeated yet shows "???" in their place (PRD 12b, REQ-100).
// Read-only: the page draws from the enemy type table and the seen record, and takes no input. Every input does nothing
// here, so cancel closes the menu.
export class BestiaryPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly text: Phaser.GameObjects.Text;
  private readonly context: MenuContext;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.text = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.objects = [this.text];
  }

  // The page is one block of text, so the menu scrolls it when it is taller than the panel. It has no cursor, so up and down scroll.
  get scrollText(): Phaser.GameObjects.Text {
    return this.text;
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    // Built on each measure, so a type seen since the menu last opened shows (the menu measures again on open).
    const lines = bestiaryLines(ENEMY_TYPES, this.context.seen).join("\n");
    this.text.setFontSize(fontPx).setWordWrapWidth(maxWidth).setText(lines);
    return { width: this.text.width, height: this.text.height };
  }

  place(x: number, y: number): void {
    this.text.setPosition(x, y);
  }

  setVisible(visible: boolean): void {
    this.text.setVisible(visible);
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
