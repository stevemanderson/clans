// Loads the gear sheets in the browser before the first scene (Inventory preview, REQ-PREVIEW-8): each is checked against the whelp's sheet for the same
// stage and direction, and its frames are put in the frame store. A missing or mismatched sheet rejects with a message naming it. Browser only.
import { GEAR_SHEET_DIR, WHELP_SHEET_DIR } from "../config/whelp-art";
import { SEXES } from "../config/sex";
import { drawingFor } from "../state/whelpArt";
import { gearSheetProblem, gearStoreKey, requiredGearSheets } from "../state/gear";
import { isMirrored, mirroredSheetJson, setWhelpFrames, sheetUrl, sourceStem } from "../state/whelp-sheets";
import { loadFrames } from "./loadSheet";

async function whelpJson(stem: string, base: string): Promise<unknown> {
  const file = `${WHELP_SHEET_DIR}/${stem}.json`;
  const response = await fetch(sheetUrl(stem, "json", base));
  if (!response.ok) {
    throw new Error(`The whelp sheet ${file} did not load (${response.status}).`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`The whelp sheet ${file} is not valid JSON.`);
  }
}

export async function loadGearSheets(base: string): Promise<void> {
  await Promise.all(
    requiredGearSheets().map(async (sheet) => {
      const { drawingId, stageId, direction, stem, size } = sheet;
      // Every drawing a whelp of either sex uses at this stage, so the gear matches whichever it is drawn over.
      const drawings = [...new Set(SEXES.map((sex) => drawingFor(sex, stageId).id))];
      const whelps = await Promise.all(
        drawings.map(async (id) => {
          const json = await whelpJson(sourceStem(id, direction), base);
          return isMirrored(id, direction) ? mirroredSheetJson(json) : json;
        }),
      );
      const url = `${base}${GEAR_SHEET_DIR}/${stem}`;
      const problem = (json: unknown): string => whelps.map((w) => gearSheetProblem(sheet, json, w)).find((p) => p !== "") ?? "";
      const frames = await loadFrames(`${url}.json`, `${url}.png`, size, problem, "gear sheet");
      setWhelpFrames(gearStoreKey(drawingId, stageId, direction), frames);
    }),
  );
}
