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

// The gap kept between a panel and the viewport's edge, in screen pixels.
export const PANEL_MARGIN_PX = 16;
const LINE_HEIGHT = 1.3;

export interface PanelShape {
  // The text size is this fraction of the viewport's shorter side, but never below `minFont`.
  fontFactor: number;
  minFont: number;
  // The padding is this many font sizes.
  padFactor: number;
  // The panel is as wide as this many characters and as tall as this many lines at that size, or the viewport allows.
  chars: number;
  lines: number;
}

// The start screen's and the lobby's panel: a smaller text size than the pause menu's, so four seats and their hints fit.
export const MENU_SHAPE: PanelShape = { fontFactor: 0.032, minFont: 10, padFactor: 0.8, chars: 60, lines: 20 };
// The pause menu's panel (every tab shares it, and a page too big for it is scaled down).
export const PAUSE_SHAPE: PanelShape = { fontFactor: 0.04, minFont: 12, padFactor: 1.2, chars: 56, lines: 16 };

export function menuPanel(width: number, height: number, shape: PanelShape = MENU_SHAPE): MenuPanel {
  const fontPx = Math.max(shape.minFont, Math.round(Math.min(width, height) * shape.fontFactor));
  const pad = Math.round(fontPx * shape.padFactor);
  const panelW = Math.max(60, Math.min(width - PANEL_MARGIN_PX * 2, Math.round(shape.chars * fontPx * CHAR_WIDTH_EM) + pad * 2));
  const panelH = Math.max(60, Math.min(height - PANEL_MARGIN_PX * 2, Math.round(shape.lines * fontPx * LINE_HEIGHT) + pad * 2));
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

export interface Band {
  top: number;
  height: number;
}

// The scroll offset of content `content` pixels tall in a view `view` pixels tall: `current` kept inside the content, and moved just
// far enough that the `band` (the cursor's row, in the content's pixels) is wholly in view. Content that fits does not scroll.
export function scrollFor(current: number, content: number, view: number, band?: Band | null): number {
  const max = Math.max(0, content - view);
  let scroll = Math.max(0, Math.min(max, current));
  if (band) {
    if (band.top < scroll) {
      scroll = band.top;
    } else if (band.top + band.height > scroll + view) {
      scroll = band.top + band.height - view;
    }
  }
  return Math.max(0, Math.min(max, Math.round(scroll)));
}

// The part of a block of text that shows: the block's top is at screen y `top` and it is `height` tall, and the view is `viewHeight` tall
// from `viewTop`. Returns the rows of the block to keep (its own pixels), or null when none of it shows.
export function cropFor(top: number, height: number, viewTop: number, viewHeight: number): { y: number; height: number } | null {
  const from = Math.max(0, viewTop - top);
  const to = Math.min(height, viewTop + viewHeight - top);
  return to > from ? { y: from, height: to - from } : null;
}

// A list of rows of differing heights in a view too short for them, shown in whole rows: where it is scrolled to (a row's top),
// and the rows to draw, `first` up to but not `end`. It moves from `current` only as far as it takes to show the cursor's row.
export function rowWindow(heights: readonly number[], gap: number, view: number, current: number, cursor: number): { scroll: number; first: number; end: number } {
  const tops: number[] = [];
  let content = 0;
  for (const height of heights) {
    tops.push(content === 0 ? 0 : content + gap);
    content = tops[tops.length - 1] + height;
  }
  const wanted = scrollFor(current, content, view, { top: tops[cursor], height: heights[cursor] });
  const first = Math.max(0, tops.findIndex((top) => top >= wanted));
  const scroll = tops[first] ?? 0;
  let end = first + 1;
  while (end < heights.length && tops[end] + heights[end] <= scroll + view) {
    end++;
  }
  return { scroll, first, end };
}
