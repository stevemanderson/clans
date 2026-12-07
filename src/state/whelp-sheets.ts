// The whelp's loaded sheets and the checks on them (Whelp art 01, REQ-WA-2, REQ-WA-6). No Phaser import; the browser loader that fills the store is
// art/loadWhelpSheets.ts. A frame is its RGBA bytes and its side in pixels.
import { DRAWINGS, STAGE_DRAW_SIZE_PX, WHELP_DIRECTIONS, WHELP_SHEET_DIR, WHELP_WALK_FRAMES, WhelpDirection } from "../config/whelp-art";

export interface WhelpFrame {
  size: number;
  rgba: Uint8ClampedArray;
}

// "welp" and "down" give "welp-walk-down", the stem of both of that sheet's files.
export function sheetStem(drawingId: string, direction: WhelpDirection): string {
  return `${drawingId}-walk-${direction}`;
}

// Whether a drawing's walk in this direction is another sheet mirrored, so it has no files of its own (REQ-WS-3).
export function isMirrored(drawingId: string, direction: WhelpDirection): boolean {
  return direction === "right" && DRAWINGS.some((d) => d.id === drawingId && d.mirrorRight);
}

// The stem of the files a drawing's walk in a direction comes from: its own, or the left one's when it is mirrored.
export function sourceStem(drawingId: string, direction: WhelpDirection): string {
  return sheetStem(drawingId, isMirrored(drawingId, direction) ? "left" : direction);
}

// A left sheet's JSON as its mirrored right sheet would have it: the walk tag is `walk_right`. Gear drawn facing right is checked against this.
export function mirroredSheetJson(json: unknown): unknown {
  const meta = (json as { meta?: { frameTags?: { name?: string }[] } }).meta;
  const frameTags = meta?.frameTags?.map((t) => (t.name === "walk_left" ? { ...t, name: "walk_right" } : t));
  return { ...(json as object), meta: { ...meta, frameTags } };
}

// A frame flipped left to right.
export function mirrorFrame({ size, rgba }: WhelpFrame): WhelpFrame {
  const out = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (y * size + x) * 4;
      out.set(rgba.subarray(from, from + 4), (y * size + size - 1 - x) * 4);
    }
  }
  return { size, rgba: out };
}

// Every sheet the game loads, as a stem and the canvas side its frames must have: each drawing in each direction that is not mirrored.
export function requiredSheets(): { stem: string; size: number }[] {
  return DRAWINGS.flatMap((d) => WHELP_DIRECTIONS.filter((dir) => !isMirrored(d.id, dir)).map((dir) => ({ stem: sheetStem(d.id, dir), size: STAGE_DRAW_SIZE_PX[d.id] })));
}

export function sheetUrl(stem: string, extension: "json" | "png", base = ""): string {
  return `${base}${WHELP_SHEET_DIR}/${stem}.${extension}`;
}

// What is wrong with one sheet's exported JSON (an Aseprite export in array form), or "" if it is fine: it must be readable, hold at least
// WHELP_WALK_FRAMES frames, and every frame must be `size` pixels square, laid side by side on one row.
export function sheetProblem(stem: string, json: unknown, size: number, dir: string = WHELP_SHEET_DIR): string {
  const file = `${dir}/${stem}.json`;
  const frames = (json as { frames?: unknown } | null)?.frames;
  if (!Array.isArray(frames)) {
    return `${file} is not an Aseprite JSON export in array form (no frames list).`;
  }
  if (frames.length < WHELP_WALK_FRAMES) {
    return `${file} has ${frames.length} frames; a walk needs ${WHELP_WALK_FRAMES}.`;
  }
  for (let i = 0; i < frames.length; i++) {
    const f = (frames[i] as { frame?: { x?: number; y?: number; w?: number; h?: number } } | null)?.frame;
    if (!f || f.w !== size || f.h !== size) {
      return `${file} frame ${i} is ${f?.w}x${f?.h}; this stage's canvas is ${size}x${size}.`;
    }
  }
  return "";
}

// The frames the game has loaded, by sheet stem. The loader fills it before the first scene; tests fill it with their own.
const store = new Map<string, WhelpFrame[]>();

export function setWhelpFrames(stem: string, frames: readonly WhelpFrame[]): void {
  store.set(stem, [...frames]);
}

export function clearWhelpFrames(): void {
  store.clear();
}

// Fills in the mirrored walks from the loaded left sheets. Call it once every required sheet is in the store.
export function setMirroredFrames(): void {
  for (const { id } of DRAWINGS) {
    for (const direction of WHELP_DIRECTIONS.filter((dir) => isMirrored(id, dir))) {
      const frames = store.get(sourceStem(id, direction));
      if (frames) {
        store.set(sheetStem(id, direction), frames.map(mirrorFrame));
      }
    }
  }
}

// How many frames a drawing's walk in a direction has.
export function whelpFrameCount(drawingId: string, direction: WhelpDirection): number {
  return store.get(sheetStem(drawingId, direction))?.length ?? WHELP_WALK_FRAMES;
}

// One frame of any loaded sheet by its stem, or undefined (monster sheets use this too: state/monster-sheets.ts).
export function storedFrame(stem: string, frame: number): WhelpFrame | undefined {
  return store.get(stem)?.[frame];
}

// One frame of a drawing's walk in a direction. A sheet that was not loaded throws, naming it.
export function whelpFrame(drawingId: string, direction: WhelpDirection, frame: number): WhelpFrame {
  const stem = sheetStem(drawingId, direction);
  const found = store.get(stem)?.[frame];
  if (!found) {
    throw new Error(`The whelp sheet ${WHELP_SHEET_DIR}/${stem} (frame ${frame}) is not loaded.`);
  }
  return found;
}
