import Phaser from "phaser";

const PANEL_COLOR = 0x141826;
const PANEL_ALPHA = 0.85;
const PANEL_EDGE_COLOR = 0x2c3450;
const TEXT_COLOR = "#e8edf5";
const MET_COLOR = "#7fd18a";
const FONT_FAMILY = "monospace";
// Gap from the screen's top-left corner, in screen pixels.
const MARGIN_PX = 8;
const PAD_PX = 4;

// A Trial's goal progress (Academy and Trials 10, REQ-87): one line per goal in a small panel fixed to the top-left
// of the screen, over the map. The Trial timer (Academy and Trials 11, REQ-89) is the panel's first line, above
// them. Drawn by the HUD camera at zoom 1, like the HUD strips (entities/Hud.ts), so it stays put while the map
// camera moves. A plain view: the lines come from goalProgress() in state/trials.ts, and the time
// from formatTrialTime() in state/trialRun.ts.
export class GoalPanel {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly lines: Phaser.GameObjects.Text[];
  private shown: string[] = [];
  private fontPx = 0;

  // One text object for the time, then one per goal; the number of goals is fixed for the run.
  constructor(scene: Phaser.Scene, goalCount: number) {
    this.g = scene.add.graphics().setDepth(0);
    this.lines = Array.from({ length: goalCount + 1 }, () =>
      scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(1),
    );
    this.objects = [this.g, ...this.lines];
  }

  // Sizes the text for the screen. Called on create and on resize.
  layout(width: number, height: number): void {
    this.fontPx = Math.max(10, Math.round(Math.min(width, height) * 0.025));
    this.shown = [];
  }

  // Shows the time, then each goal's line, in green once met. Redraws only when a line changed, so the time
  // redraws once a second.
  update(time: string, goalLines: readonly { text: string; met: boolean }[]): void {
    const goals = [{ text: `Time ${time}`, met: false }, ...goalLines];
    // The met flag is part of the key, since it changes the colour.
    const next = goals.map((goal) => `${goal.met}|${goal.text}`);
    if (next.length === this.shown.length && next.every((line, i) => line === this.shown[i])) {
      return;
    }
    this.shown = next;
    let y = MARGIN_PX + PAD_PX;
    let maxW = 0;
    goals.forEach((goal, i) => {
      const text = this.lines[i];
      text.setFontSize(this.fontPx).setColor(goal.met ? MET_COLOR : TEXT_COLOR).setText(goal.text);
      text.setPosition(MARGIN_PX + PAD_PX, y);
      y += Math.ceil(text.height);
      maxW = Math.max(maxW, Math.ceil(text.width));
    });
    const w = maxW + PAD_PX * 2;
    const h = y - MARGIN_PX + PAD_PX;
    this.g.clear();
    this.g.fillStyle(PANEL_EDGE_COLOR, 1).fillRect(MARGIN_PX - 1, MARGIN_PX - 1, w + 2, h + 2);
    this.g.fillStyle(PANEL_COLOR, PANEL_ALPHA).fillRect(MARGIN_PX, MARGIN_PX, w, h);
  }
}
