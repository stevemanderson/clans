import Phaser from "phaser";
import { ENEMY_TYPES } from "../config/enemy-types";
import { bestiaryLines } from "../state/enemy-types";
import { MENU_TEXT_DEPTH, MenuPage, MenuSize } from "./MenuPage";

const TEXT_COLOR = "#e8edf5";
const FONT_FAMILY = "monospace";

// The bestiary tab (PRD 12, REQ-39). Lists each enemy type with its name, Max HP, contact damage and speed (roam and chase).
// Read-only: the page draws from the enemy type table and takes no input. Every input does nothing here, so cancel closes the menu.
export class BestiaryPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly text: Phaser.GameObjects.Text;
  private readonly lines: string;

  constructor(scene: Phaser.Scene) {
    // The table is config and does not change during play, so the lines are built once.
    this.lines = bestiaryLines(ENEMY_TYPES).join("\n");
    this.text = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(MENU_TEXT_DEPTH).setVisible(false);
    this.objects = [this.text];
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    this.text.setFontSize(fontPx).setWordWrapWidth(maxWidth).setText(this.lines);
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
