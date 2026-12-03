import type { Rect } from "./menu";
import { cropFor } from "./menuPanel";

// The rows of a menu page (UI theme 02): lines of text, label and value rows, gaps and rules, with one selected row.
// Pure: no Phaser import, so the layout and the highlight are tested without it.
export type Tone = "text" | "muted" | "good" | "bad" | "accent";

export type RowSpec =
  // One line (or wrapped lines) across the page's width.
  | { kind: "line"; text: string; tone?: Tone }
  // A label on the left and a value right-aligned on the right. A selectable row takes the cursor.
  | { kind: "row"; label: string; value: string; tone?: Tone; selectable?: boolean }
  | { kind: "gap" }
  | { kind: "rule" };

// The vertical size of a gap and of a rule, in font sizes.
export const GAP_EM = 0.6;
export const RULE_EM = 0.5;

// The top of each row and the total height, from the rows' heights, one after the other.
export function rowTops(heights: readonly number[]): { tops: number[]; total: number } {
  const tops: number[] = [];
  let y = 0;
  for (const h of heights) {
    tops.push(y);
    y += h;
  }
  return { tops, total: y };
}

// The index in `specs` of the n-th selectable row (counting from 0), or -1 when there is none.
export function selectableIndex(specs: readonly RowSpec[], n: number): number {
  let seen = 0;
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    if (spec.kind === "row" && spec.selectable) {
      if (seen === n) {
        return i;
      }
      seen++;
    }
  }
  return -1;
}

// The width a value may take beside its label: what is left of the row after the label and the gap between them.
export function valueWidth(rowWidth: number, labelWidth: number, columnGap: number, minWidth = 20): number {
  return Math.max(minWidth, rowWidth - labelWidth - columnGap);
}

// The highlight under a selected row: the row's rectangle cut to the view, with a marker down its left edge. Null when the row is outside the view.
export function highlight(x: number, top: number, width: number, height: number, viewTop: number, viewHeight: number, markerPx: number): { fill: Rect; marker: Rect } | null {
  const crop = cropFor(top, height, viewTop, viewHeight);
  if (!crop) {
    return null;
  }
  const y = top + crop.y;
  return { fill: { x, y, width, height: crop.height }, marker: { x, y, width: markerPx, height: crop.height } };
}

// A press on a row (UI theme 02, REQ-6): down marks the row under the pointer, and any later step clears it.
export function pressedRow(rowTops_: readonly number[], rowHeights: readonly number[], pointerY: number, contentTop: number): number {
  const local = pointerY - contentTop;
  for (let i = 0; i < rowTops_.length; i++) {
    if (local >= rowTops_[i] && local < rowTops_[i] + rowHeights[i]) {
      return i;
    }
  }
  return -1;
}

// The index in `specs` of the last selectable row, or -1.
export function lastSelectableIndex(specs: readonly RowSpec[]): number {
  for (let i = specs.length - 1; i >= 0; i--) {
    const spec = specs[i];
    if (spec.kind === "row" && spec.selectable) {
      return i;
    }
  }
  return -1;
}

// The band a page reports for its cursor row so scrolling keeps it in view. The first selectable row's band reaches up to the top of the
// list and the last one's down to its end, so the heading above and the plain lines below the cursor's reach scroll into view when the
// cursor gets there. Without that, content past the last selectable row could never be reached.
export function cursorBand(specs: readonly RowSpec[], tops: readonly number[], heights: readonly number[], selected: number): { top: number; height: number } | null {
  if (selected < 0 || selected >= specs.length) {
    return null;
  }
  let top = tops[selected];
  let bottom = top + heights[selected];
  if (selected === selectableIndex(specs, 0)) {
    top = 0;
  }
  if (selected === lastSelectableIndex(specs)) {
    bottom = tops[tops.length - 1] + heights[heights.length - 1];
  }
  return { top, height: bottom - top };
}

// Which selectable row (counting from 0) the row at `index` is, or -1 when it is not selectable. The reverse of `selectableIndex`.
export function selectableOrdinal(specs: readonly RowSpec[], index: number): number {
  let n = 0;
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    if (spec.kind === "row" && spec.selectable) {
      if (i === index) {
        return n;
      }
      n++;
    }
  }
  return -1;
}
