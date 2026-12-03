import Phaser from "phaser";
import type { Band } from "../state/menuPanel";

// The top and height, in the text's own pixels, of the line `index` of `lines` once the text is wrapped. Used by a scrollable page to
// tell the menu where its cursor row is, so scrolling keeps it in view (UI theme 01, REQ-8).
export function lineBand(text: Phaser.GameObjects.Text, lines: readonly string[], index: number): Band {
  const total = Math.max(1, text.getWrappedText().length);
  const lineH = text.height / total;
  const before = index <= 0 ? 0 : text.getWrappedText(lines.slice(0, index).join("\n")).length;
  const own = Math.max(1, text.getWrappedText(lines[index] ?? "").length);
  return { top: before * lineH, height: own * lineH };
}

// The height of one wrapped line of the text, for scrolling by a line.
export function lineHeightOf(text: Phaser.GameObjects.Text): number {
  return text.height / Math.max(1, text.getWrappedText().length);
}
