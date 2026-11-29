import Phaser from "phaser";

// Generic placeholder scene: proves the toolchain renders. Replace with the Academy scene.
export class SampleScene extends Phaser.Scene {
  constructor() {
    super("SampleScene");
  }

  create(): void {
    const { width, height } = this.scale;

    const frame = this.add.rectangle(width / 2, height / 2, 160, 160, 0x3b6ea5);
    frame.setStrokeStyle(4, 0xe8edf5);

    this.add
      .text(width / 2, height / 2 - 120, "Clans", {
        fontFamily: "monospace",
        fontSize: "32px",
        color: "#e8edf5",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 + 120, "POC scaffold: Phaser + TypeScript + Vite", {
        fontFamily: "monospace",
        fontSize: "14px",
        color: "#8a95a8",
      })
      .setOrigin(0.5);
  }
}
