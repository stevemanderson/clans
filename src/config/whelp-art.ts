// The whelp's drawings and sizes (Growth stages PRD, REQ-10, REQ-11). No Phaser import. Placeholders drawn from the proportions of the
// designer's sheet (growth-stages-male.png) until the real pixel art exists: a big head on a short body for a Welp, taller with a smaller
// head for a Fledgling, tall and broad with long legs for an Integrum. Replace a drawing, or add a female one, here and nowhere else.
import type { Sex } from "./sex";

// What a part is, which picks its colour: the clan's body colour, the clan's markings, or the eyes. The outline is drawn behind every part in the
// player's join colour.
export type PartRole = "body" | "marking" | "eye";

// One rectangle of a drawing, as fractions (0 to 1) of the drawn box, so a drawing can be drawn at any size.
export interface DrawnPart {
  role: PartRole;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DrawingDef {
  id: string;
  parts: readonly DrawnPart[];
}

const body = (x: number, y: number, w: number, h: number): DrawnPart => ({ role: "body", x, y, w, h });
const marking = (x: number, y: number, w: number, h: number): DrawnPart => ({ role: "marking", x, y, w, h });
const eye = (x: number, y: number, w: number, h: number): DrawnPart => ({ role: "eye", x, y, w, h });

export const DRAWINGS: readonly DrawingDef[] = [
  {
    id: "male-welp",
    parts: [
      body(0.2, 0, 0.6, 0.44), // a big head
      body(0.3, 0.44, 0.4, 0.3), // a short body
      body(0.1, 0.48, 0.18, 0.26), // stubby arms
      body(0.72, 0.48, 0.18, 0.26),
      body(0.3, 0.74, 0.16, 0.26), // short legs
      body(0.54, 0.74, 0.16, 0.26),
      marking(0.3, 0.6, 0.4, 0.1),
      eye(0.3, 0.2, 0.12, 0.1),
      eye(0.58, 0.2, 0.12, 0.1),
    ],
  },
  {
    id: "male-fledgling",
    parts: [
      body(0.25, 0, 0.5, 0.34),
      body(0.3, 0.34, 0.4, 0.34),
      body(0.1, 0.36, 0.18, 0.34),
      body(0.72, 0.36, 0.18, 0.34),
      body(0.3, 0.68, 0.16, 0.32),
      body(0.54, 0.68, 0.16, 0.32),
      marking(0.3, 0.5, 0.4, 0.08),
      eye(0.32, 0.14, 0.1, 0.08),
      eye(0.58, 0.14, 0.1, 0.08),
    ],
  },
  {
    id: "male-integrum",
    parts: [
      body(0.3, 0, 0.4, 0.26),
      body(0.22, 0.26, 0.56, 0.36), // broad chest
      body(0.04, 0.28, 0.2, 0.4), // thick arms
      body(0.76, 0.28, 0.2, 0.4),
      body(0.26, 0.62, 0.2, 0.38), // long legs
      body(0.54, 0.62, 0.2, 0.38),
      marking(0.36, 0.34, 0.28, 0.06), // the abdomen
      marking(0.36, 0.46, 0.28, 0.06),
      eye(0.34, 0.09, 0.1, 0.06),
      eye(0.56, 0.09, 0.1, 0.06),
    ],
  },
];

// The drawing each sex uses for each stage, by stage id (config/stages.ts). Only the male drawings exist so far, so the female table is empty and
// the male drawing stands in (REQ-10). Add a female entry for a stage and it is used at once.
export const WHELP_DRAWINGS: Readonly<Record<Sex, Readonly<Record<string, string>>>> = {
  male: { welp: "male-welp", fledgling: "male-fledgling", integrum: "male-integrum" },
  female: {},
};

// The side of the drawn box, in pixels, by stage id (REQ-11). Welp is smallest and Integrum largest, as on the sheet. This is the drawn size
// only: the hitbox and movement bound stay WHELP_SIZE (config/whelp.ts).
export const STAGE_DRAW_SIZE_PX: Readonly<Record<string, number>> = { welp: 12, fledgling: 16, integrum: 20 };
