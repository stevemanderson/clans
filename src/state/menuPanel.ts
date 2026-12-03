import { CHAR_WIDTH_EM } from "../config/theme";
import type { Rect } from "./menu";

// The panel the start screen and the lobby draw in (UI theme 01, REQ-10). Its size and its text size depend on the viewport and on nothing
// else, so the menu never changes size when its content does, and it stays inside the viewport. Content that does not fit scrolls inside it.
export interface MenuPanel {
  fontPx: number;
  pad: number;
  // The panel's fill, and the area inside its padding that the text fills.
  panel: Rect;
  inner: Rect;
}

// The gap kept between the panel and the viewport's edge, in screen pixels.
const MARGIN_PX = 16;
// The panel is as wide as this many characters and as tall as this many lines, or the viewport allows.
const PANEL_CHARS = 60;
const PANEL_LINES = 16;
const LINE_HEIGHT = 1.3;

export function menuPanel(width: number, height: number): MenuPanel {
  const fontPx = Math.max(10, Math.round(Math.min(width, height) * 0.035));
  const pad = Math.round(fontPx * 0.8);
  const panelW = Math.max(60, Math.min(width - MARGIN_PX * 2, Math.round(PANEL_CHARS * fontPx * CHAR_WIDTH_EM) + pad * 2));
  const panelH = Math.max(60, Math.min(height - MARGIN_PX * 2, Math.round(PANEL_LINES * fontPx * LINE_HEIGHT) + pad * 2));
  const x = Math.round((width - panelW) / 2);
  const y = Math.round((height - panelH) / 2);
  return {
    fontPx,
    pad,
    panel: { x, y, width: panelW, height: panelH },
    inner: { x: x + pad, y: y + pad, width: panelW - pad * 2, height: panelH - pad * 2 },
  };
}

export interface WindowOptions {
  // The first `pinHead` and last `pinTail` lines always show. The lines between them scroll.
  pinHead: number;
  pinTail: number;
  // The index (in `lines`) of the line that must stay in view, such as the cursor's row.
  focus: number;
  // Whether these lines fit the panel. The scene measures its own text.
  fits: (shown: string[]) => boolean;
}

// The lines to show: all of them when they fit, else a window of the scrolling part that holds the focus line, with a line each
// for what is above and below. The window shrinks from the side farther from the focus first, so the focus line always stays.
export function windowLines(lines: string[], opts: WindowOptions): string[] {
  const head = lines.slice(0, opts.pinHead);
  const tail = opts.pinTail > 0 ? lines.slice(lines.length - opts.pinTail) : [];
  const mid = lines.slice(opts.pinHead, lines.length - opts.pinTail);
  const focus = Math.max(0, Math.min(mid.length - 1, opts.focus - opts.pinHead));
  let lo = 0;
  let hi = mid.length;
  for (;;) {
    const shown = [...head];
    if (lo > 0) {
      shown.push(`  ... ${lo} more above`);
    }
    shown.push(...mid.slice(lo, hi));
    if (hi < mid.length) {
      shown.push(`  ... ${mid.length - hi} more below`);
    }
    shown.push(...tail);
    if (hi - lo <= 1 || opts.fits(shown)) {
      return shown;
    }
    if (focus - lo > hi - 1 - focus) {
      lo++;
    } else {
      hi--;
    }
  }
}
