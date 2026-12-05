// An exported animated sheet (Aseprite's JSON with its PNG), read into plain data, and how a tag plays (Art previewer, REQ-PREV-7). Pure functions with
// no Phaser import. Both of Aseprite's export styles load: `frames` as a hash (the default) or as an array.

export interface SheetFrame {
  // The frame's rectangle in the PNG.
  x: number;
  y: number;
  w: number;
  h: number;
  // How long the frame shows, in milliseconds.
  duration: number;
}

export type TagDirection = "forward" | "reverse" | "pingpong" | "pingpong_reverse";

export interface SheetTag {
  name: string;
  from: number;
  to: number;
  direction: TagDirection;
}

export interface Sheet {
  frames: SheetFrame[];
  tags: SheetTag[];
}

export type ParsedSheet = { ok: true; sheet: Sheet } | { ok: false; error: string };

const DEFAULT_DURATION_MS = 100;
const DIRECTIONS: readonly string[] = ["forward", "reverse", "pingpong", "pingpong_reverse"];

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

// Reads the JSON text of an export. A file that is not an export, or has a frame with no rectangle, returns an error that says why, and throws nothing.
export function parseSheet(text: string): ParsedSheet {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Not JSON." };
  }
  if (typeof data !== "object" || data === null) {
    return { ok: false, error: "Not an Aseprite export: expected an object." };
  }
  const root = data as { frames?: unknown; meta?: { frameTags?: unknown } };
  const raw = root.frames;
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "Not an Aseprite export: it has no frames." };
  }
  // A hash keeps its frames in the order they were exported; an array is already in order.
  const list: unknown[] = Array.isArray(raw) ? raw : Object.values(raw);
  const frames: SheetFrame[] = [];
  for (let i = 0; i < list.length; i++) {
    const f = list[i] as { frame?: { x?: unknown; y?: unknown; w?: unknown; h?: unknown }; duration?: unknown } | null;
    const x = num(f?.frame?.x);
    const y = num(f?.frame?.y);
    const w = num(f?.frame?.w);
    const h = num(f?.frame?.h);
    if (x === null || y === null || w === null || h === null) {
      return { ok: false, error: `Frame ${i} has no frame rectangle.` };
    }
    frames.push({ x, y, w, h, duration: num(f?.duration) ?? DEFAULT_DURATION_MS });
  }
  if (frames.length === 0) {
    return { ok: false, error: "The sheet has no frames." };
  }
  const tags: SheetTag[] = [];
  const rawTags = root.meta?.frameTags;
  if (Array.isArray(rawTags)) {
    for (const t of rawTags as { name?: unknown; from?: unknown; to?: unknown; direction?: unknown }[]) {
      const from = num(t?.from);
      const to = num(t?.to);
      if (typeof t?.name !== "string" || from === null || to === null) {
        return { ok: false, error: "A tag has no name, from or to." };
      }
      const direction = DIRECTIONS.includes(String(t.direction)) ? (t.direction as TagDirection) : "forward";
      tags.push({ name: t.name, from, to, direction });
    }
  }
  return { ok: true, sheet: { frames, tags } };
}

// The frame numbers a tag plays through once, in order, by its direction. Numbers outside the sheet are left out, so a bad tag plays what it can.
export function tagSequence(sheet: Sheet, tag: SheetTag): number[] {
  const lo = Math.max(0, Math.min(tag.from, tag.to));
  const hi = Math.min(sheet.frames.length - 1, Math.max(tag.from, tag.to));
  const up: number[] = [];
  for (let i = lo; i <= hi; i++) {
    up.push(i);
  }
  const down = [...up].reverse();
  // A ping-pong goes there and back without showing either end twice.
  const back = (a: number[]) => a.slice(1, Math.max(1, a.length - 1));
  switch (tag.direction) {
    case "reverse":
      return down;
    case "pingpong":
      return [...up, ...back(down)];
    case "pingpong_reverse":
      return [...down, ...back(up)];
    default:
      return up;
  }
}
