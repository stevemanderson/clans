// The look of every menu and screen, in one place (UI theme 01). No Phaser import, so tests can read it.
// A file that draws text or a panel takes its font and colours from here and defines none of its own.

// The bundled pixel font (public/fonts, VT323, SIL Open Font License). `monospace` is the fallback while it loads or if it fails.
// index.html's @font-face scales it (size-adjust) so a character is 0.6 of the font size wide, the same as the default monospace,
// so every size and fit rule written for monospace holds.
export const FONT_FAMILY = "VT323, monospace";
export const CHAR_WIDTH_EM = 0.6;

// Colours as the numbers Phaser's Graphics takes.
export const PALETTE = {
  backdrop: 0x0b0d12,
  panel: 0x141826,
  edge: 0x2c3450,
  accent: 0x7fd1ff,
  // A cursor that must stand apart from accent outlines (the Skills tab).
  highlight: 0xffd479,
  hp: 0xd9485f,
  frame: 0x1a1020,
  // The panel's bevel: a lighter line on the top and left inside edge, a darker one on the bottom and right.
  bevelLight: 0x333f66,
  bevelDark: 0x0a0c13,
  shadow: 0x000000,
} as const;

// The same colours as the strings a Text takes.
export const CSS = {
  text: "#e8edf5",
  muted: "#aab4c8",
  accent: "#7fd1ff",
  good: "#7fd18a",
  bad: "#ff7a6b",
  notice: "#ffd479",
  ink: "#1a1020",
  backdrop: "#0b0d12",
} as const;

export const PANEL_SHADOW_PX = 2;
export const PANEL_SHADOW_ALPHA = 0.5;
export const PANEL_BEVEL_PX = 1;

export interface PanelRect {
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  alpha: number;
}

// The rectangles of a panel whose fill is (x, y, width, height), in drawing order: the shadow below it and to its right,
// the one-pixel edge around it, the fill, then the bevel inside the fill. The bevel sits inside the fill, so the content does not move.
// `alpha` is the fill's, for a panel the map shows through. The shadow and bevel scale with it.
export function panelRects(x: number, y: number, width: number, height: number, alpha = 1): PanelRect[] {
  const b = PANEL_BEVEL_PX;
  const s = PANEL_SHADOW_PX;
  return [
    { x: x - 1 + s, y: y - 1 + s, width: width + 2, height: height + 2, color: PALETTE.shadow, alpha: PANEL_SHADOW_ALPHA * alpha },
    { x: x - 1, y: y - 1, width: width + 2, height: height + 2, color: PALETTE.edge, alpha: 1 },
    { x, y, width, height, color: PALETTE.panel, alpha },
    { x, y, width, height: b, color: PALETTE.bevelLight, alpha },
    { x, y: y + b, width: b, height: height - b * 2, color: PALETTE.bevelLight, alpha },
    { x, y: y + height - b, width, height: b, color: PALETTE.bevelDark, alpha },
    { x: x + width - b, y: y + b, width: b, height: height - b * 2, color: PALETTE.bevelDark, alpha },
  ];
}
