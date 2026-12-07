// The whelp's art: which sheet each sex and stage uses, and the drawn size of each stage (Whelp art 01, REQ-WA-1 to REQ-WA-3). No Phaser import.
// The art is the designer's: one exported sheet per stage and direction, `public/art/whelp/<stem>-walk-<dir>.png` and `.json` (the sources are the
// `.aseprite` files in `art/whelp/`). Replace a sheet by overwriting its files, or add a female one in WHELP_DRAWINGS below.
import type { Sex } from "./sex";

// A drawing is one stage's set of sheets, named by the stem of its files (`welp` for `welp-walk-down.png`).
export interface DrawingDef {
  id: string;
  // The walk right is the walk left mirrored, so there is no right sheet (Welp side and back walks, REQ-WS-3).
  mirrorRight?: boolean;
  // The parts of the drawing that gear can hide (Inventory preview, REQ-PREVIEW-10), by tag, each a box in the drawing's own canvas pixels for each
  // direction it shows in (the same box for every walk frame). The inventory preview uses `down`. The art says which parts there are; none are marked yet.
  parts?: Readonly<Record<string, Readonly<Partial<Record<WhelpDirection, PartBox>>>>>;
}

export interface PartBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

// The drawings of worn gear, by id (Inventory preview, REQ-PREVIEW-3). Each is drawn per stage on the whelp's own canvas and named by an item's
// overlay. For each stage it lists, it has one animated sheet per direction, `public/art/gear/<id>-<stage>-walk-<dir>.png` and `.json`, with the same
// frame size, tags and frame count as the whelp's sheet for that stage (REQ-PREVIEW-8). A stage it does not list shows a placeholder shape on the inventory page and nothing in the world.
export interface GearDrawingDef {
  id: string;
  stages: readonly string[];
}
// `example-cap` is a script-made stand-in (scripts/make-gear-sheets.mjs). Overwrite its files with real art.
export const GEAR_DRAWINGS: readonly GearDrawingDef[] = [{ id: "example-cap", stages: ["welp", "fledgling", "integrum"] }];
export const GEAR_SHEET_DIR = "art/gear";

export const DRAWINGS: readonly DrawingDef[] = [{ id: "welp", mirrorRight: true }, { id: "fledgling" }, { id: "integrum" }];

// The drawing each sex uses for each stage, by stage id (config/stages.ts). Only the male drawings exist so far, so the female table is empty and
// the male drawing stands in. Add a female entry for a stage and it is used at once.
export const WHELP_DRAWINGS: Readonly<Record<Sex, Readonly<Record<string, string>>>> = {
  male: { welp: "welp", fledgling: "fledgling", integrum: "integrum" },
  female: {},
};

// The side of a stage's canvas, in pixels, by stage id: the designer's art is 32, 48 and 64 px square, a whelp two, three and four tiles wide. This
// is the drawn size only: the hitbox and movement bound stay WHELP_SIZE (config/whelp.ts). The pixels are never scaled in the game.
export const STAGE_DRAW_SIZE_PX: Readonly<Record<string, number>> = { welp: 32, fledgling: 48, integrum: 64 };

// The four directions a whelp faces, and the fewest frames a walk may have. A whelp's walk plays every frame its sheet holds (REQ-WS-2); a monster's plays the first four.
export const WHELP_DIRECTIONS = ["down", "up", "left", "right"] as const;
export type WhelpDirection = (typeof WHELP_DIRECTIONS)[number];
export const WHELP_WALK_FRAMES = 4;

// Where the exported sheets are served from, under the site root.
export const WHELP_SHEET_DIR = "art/whelp";

// The colours the designer drew with, by role (REQ-WA-4). The recolour finds these and swaps them for the clan's and the player's.
export const SHEET_COLORS = {
  outline: 0x00f8fb, // the cyan outline: the player's join colour
  body: 0xd5c95e, // the brightest yellow: the clan colour
  bodyShade: 0xada343, // the middle yellow: a darker shade of the clan colour
  bodyMid: 0xb6ac4c, // the middle yellow of the Welp's side walk
  bodyDark: 0x918940, // the darkest yellow
  marking: 0x543e25, // the brown of the ears: the clan's marking colour
  markingDark: 0x3c281b,
} as const;
// How much of the colour is kept for each darker tone, worked out from the designer's own yellows and browns.
export const SHADE_KEEP = { bodyShade: 0.81, bodyMid: 0.85, bodyDark: 0.68, markingDark: 0.71 } as const;
