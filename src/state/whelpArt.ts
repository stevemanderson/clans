// Which drawing and size a whelp is drawn with (Growth stages PRD, REQ-10, REQ-11). Pure functions with no Phaser import.
import { DRAWINGS, DrawingDef, STAGE_DRAW_SIZE_PX, WHELP_DRAWINGS } from "../config/whelp-art";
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
