// The checks on an exported sheet (Art previewer, REQ-PREV-8). They return warnings, never errors, so a sheet that breaks a rule can still be looked at.
// Pure functions with no Phaser import.
import type { Sheet } from "./art-sheet";

// Frame sizes are multiples of this (the pixel-art conventions in references/documents/stack.md).
export const FRAME_MULTIPLE_PX = 8;
// Tags a sheet should have.
export const EXPECTED_TAGS: readonly string[] = ["idle", "walk"];

export interface SheetInfo {
  // The first frame's size, and how many frames there are.
  width: number;
  height: number;
  frameCount: number;
}

export function sheetInfo(sheet: Sheet): SheetInfo {
  return { width: sheet.frames[0]?.w ?? 0, height: sheet.frames[0]?.h ?? 0, frameCount: sheet.frames.length };
}

export function checkSheet(sheet: Sheet): string[] {
  const warnings: string[] = [];
  const first = sheet.frames[0];
  if (!first) {
    return ["The sheet has no frames."];
  }
  const off = sheet.frames.map((f, i) => ({ f, i })).filter(({ f }) => f.w % FRAME_MULTIPLE_PX !== 0 || f.h % FRAME_MULTIPLE_PX !== 0);
  if (off.length > 0) {
    const where = off.slice(0, 5).map(({ f, i }) => `${i} (${f.w} by ${f.h})`).join(", ");
    warnings.push(`Each frame side should be a multiple of ${FRAME_MULTIPLE_PX}; these are not: ${where}${off.length > 5 ? ", and more" : ""}.`);
  }
  const odd = sheet.frames.map((f, i) => ({ f, i })).filter(({ f }) => f.w !== first.w || f.h !== first.h);
  if (odd.length > 0) {
    const where = odd.slice(0, 5).map(({ f, i }) => `${i} (${f.w} by ${f.h})`).join(", ");
    warnings.push(`Frames should all be ${first.w} by ${first.h}; these differ: ${where}${odd.length > 5 ? ", and more" : ""}.`);
  }
  for (const name of EXPECTED_TAGS) {
    if (!sheet.tags.some((t) => t.name === name)) {
      warnings.push(`There is no "${name}" tag.`);
    }
  }
  for (const t of sheet.tags) {
    const last = sheet.frames.length - 1;
    if (!Number.isInteger(t.from) || !Number.isInteger(t.to) || t.from < 0 || t.to < 0 || t.from > last || t.to > last) {
      warnings.push(`The tag "${t.name}" runs from frame ${t.from} to ${t.to}, but the sheet has frames 0 to ${last}.`);
    } else if (t.from > t.to) {
      warnings.push(`The tag "${t.name}" starts at frame ${t.from}, after its end at ${t.to}.`);
    }
  }
  return warnings;
}
