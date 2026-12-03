// Which drawing and size a whelp is drawn with (Growth stages PRD, REQ-10, REQ-11). Pure functions with no Phaser import.
import { DRAWINGS, DrawingDef, PartRole, STAGE_DRAW_SIZE_PX, WHELP_DRAWINGS } from "../config/whelp-art";
import { DEFAULT_SEX, Sex } from "../config/sex";
import { STAGES, StageDef } from "../config/stages";

type DrawingTable = Readonly<Record<Sex, Readonly<Record<string, string>>>>;

// The drawing for a sex at a stage. Where the sex has none for that stage, the male one is used, so a female whelp is drawn from the first build (REQ-10).
export function drawingFor(sex: Sex, stageId: string, table: DrawingTable = WHELP_DRAWINGS, drawings: readonly DrawingDef[] = DRAWINGS): DrawingDef {
  const id = table[sex]?.[stageId] ?? table[DEFAULT_SEX][stageId];
  const found = drawings.find((d) => d.id === id);
  if (!found) {
    throw new Error(`No drawing for ${sex} at stage ${stageId}. Add one to config/whelp-art.ts.`);
  }
  return found;
}

// The drawn side, in pixels, for a stage (REQ-11).
export function drawSizeFor(stageId: string, sizes: Readonly<Record<string, number>> = STAGE_DRAW_SIZE_PX): number {
  const size = sizes[stageId];
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) {
    throw new Error(`No drawn size for stage ${stageId}. Set it in STAGE_DRAW_SIZE_PX in config/whelp-art.ts.`);
  }
  return size;
}

// Checks the art tables at startup: every stage has a male drawing and a size, every drawing named exists, and the sizes rise with the stage.
export function validateArt(
  stages: readonly StageDef[] = STAGES,
  table: DrawingTable = WHELP_DRAWINGS,
  drawings: readonly DrawingDef[] = DRAWINGS,
  sizes: Readonly<Record<string, number>> = STAGE_DRAW_SIZE_PX,
): void {
  let previous = 0;
  for (const stage of stages) {
    drawingFor(DEFAULT_SEX, stage.id, table, drawings);
    const size = drawSizeFor(stage.id, sizes);
    if (size <= previous) {
      throw new Error(`The drawn size of ${stage.name} (${size}) must be larger than the stage before (${previous}). Fix config/whelp-art.ts.`);
    }
    previous = size;
  }
  for (const [sex, byStage] of Object.entries(table)) {
    for (const [stageId, drawingId] of Object.entries(byStage)) {
      if (!drawings.some((d) => d.id === drawingId)) {
        throw new Error(`The ${sex} drawing for ${stageId} names "${drawingId}", which is not in DRAWINGS. Fix config/whelp-art.ts.`);
      }
    }
  }
}

// A rectangle of a drawing in whole pixels, inside a texture of `size` by `size`.
export interface PixelPart {
  role: PartRole;
  x: number;
  y: number;
  w: number;
  h: number;
}

// The drawing's parts in whole pixels for a texture `size` wide. A one-pixel margin is left all round for the outline, which is drawn one pixel
// outside each part. Every part is at least one pixel.
export function partRects(drawing: DrawingDef, size: number): PixelPart[] {
  const inner = size - 2;
  return drawing.parts.map((p) => {
    const x0 = 1 + Math.round(p.x * inner);
    const y0 = 1 + Math.round(p.y * inner);
    const x1 = 1 + Math.round((p.x + p.w) * inner);
    const y1 = 1 + Math.round((p.y + p.h) * inner);
    return { role: p.role, x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  });
}
