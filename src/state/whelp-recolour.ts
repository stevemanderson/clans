// Recolouring a whelp's frame (Whelp art 01, REQ-WA-4, REQ-WA-5). Pure functions over RGBA pixels, no Phaser or DOM.
import { SHADE_KEEP, SHEET_COLORS } from "../config/whelp-art";

export interface WhelpPaint {
  body: number;
  marking: number;
  outline: number;
}

// A colour darkened: each channel keeps `keep` (0 to 1) of its value.
export function shade(color: number, keep: number): number {
  const part = (shift: number): number => Math.max(0, Math.min(255, Math.round(((color >> shift) & 0xff) * keep)));
  return (part(16) << 16) | (part(8) << 8) | part(0);
}

// The pixel colour a source colour becomes, or null if it stays as drawn.
function swapTable(paint: WhelpPaint): Map<number, number> {
  return new Map<number, number>([
    [SHEET_COLORS.outline, paint.outline],
    [SHEET_COLORS.body, paint.body],
    [SHEET_COLORS.bodyShade, shade(paint.body, SHADE_KEEP.bodyShade)],
    [SHEET_COLORS.bodyMid, shade(paint.body, SHADE_KEEP.bodyMid)],
    [SHEET_COLORS.bodyDark, shade(paint.body, SHADE_KEEP.bodyDark)],
    [SHEET_COLORS.marking, paint.marking],
    [SHEET_COLORS.markingDark, shade(paint.marking, SHADE_KEEP.markingDark)],
  ]);
}

// A copy of the frame's RGBA bytes with each designer colour swapped for its role's colour. Alpha is kept, and a colour that is not one of the
// designer's (black, the grey eyes, the shadow, anything else) is left as it is. A fully transparent pixel is left alone.
export function recolour(rgba: ArrayLike<number>, paint: WhelpPaint): Uint8ClampedArray {
  const out = Uint8ClampedArray.from(rgba);
  const swap = swapTable(paint);
  for (let i = 0; i + 3 < out.length; i += 4) {
    if (out[i + 3] === 0) {
      continue;
    }
    const to = swap.get((out[i] << 16) | (out[i + 1] << 8) | out[i + 2]);
    if (to !== undefined) {
      out[i] = (to >> 16) & 0xff;
      out[i + 1] = (to >> 8) & 0xff;
      out[i + 2] = to & 0xff;
    }
  }
  return out;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
}

// A frame of `src` pixels square as coloured rectangles at `dst` pixels square, for drawing without a texture (the lobby preview and the art
// previewer). Each target pixel takes the commonest opaque colour of the source pixels it covers, so a thin outline survives a shrink, and is
// left empty if less than half of them are opaque. At dst equal to src every pixel is its own. Runs of one colour along a row are one rectangle.
export function frameRects(rgba: ArrayLike<number>, src: number, dst: number): Rect[] {
  const rects: Rect[] = [];
  const px = (x: number, y: number): number => (y * src + x) * 4;
  for (let y = 0; y < dst; y++) {
    const y0 = Math.floor((y * src) / dst);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * src) / dst));
    let run: Rect | null = null;
    for (let x = 0; x < dst; x++) {
      const x0 = Math.floor((x * src) / dst);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * src) / dst));
      const votes = new Map<number, number>();
      let opaque = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const i = px(sx, sy);
          if (rgba[i + 3] >= 128) {
            opaque++;
            const c = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
            votes.set(c, (votes.get(c) ?? 0) + 1);
          }
        }
      }
      let color = -1;
      if (opaque * 2 >= (y1 - y0) * (x1 - x0)) {
        let best = 0;
        for (const [c, n] of votes) {
          if (n > best) {
            best = n;
            color = c;
          }
        }
      }
      if (color >= 0 && run && run.color === color && run.x + run.w === x) {
        run.w += 1;
      } else {
        if (run) {
          rects.push(run);
        }
        run = color >= 0 ? { x, y, w: 1, h: 1, color } : null;
      }
    }
    if (run) {
      rects.push(run);
    }
  }
  return rects;
}
