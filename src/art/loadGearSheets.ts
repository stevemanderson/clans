// Loads the gear sheets in the browser before the first scene (Inventory preview, REQ-PREVIEW-8): each is checked against the whelp's sheet for the same
// stage and direction, and its frames are put in the frame store. A missing or mismatched sheet rejects with a message naming it. Browser only.
import { GEAR_SHEET_DIR, WHELP_SHEET_DIR } from "../config/whelp-art";
import { SEXES } from "../config/sex";
import { drawingFor } from "../state/whelpArt";
import { gearSheetProblem, gearStoreKey, requiredGearSheets } from "../state/gear";
import { setWhelpFrames, sheetStem, sheetUrl } from "../state/whelp-sheets";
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
      const stems = [...new Set(SEXES.map((sex) => sheetStem(drawingFor(sex, stageId).id, direction)))];
      const whelps = await Promise.all(stems.map((stem) => whelpJson(stem, base)));
      const url = `${base}${GEAR_SHEET_DIR}/${stem}`;
      const problem = (json: unknown): string => whelps.map((w) => gearSheetProblem(sheet, json, w)).find((p) => p !== "") ?? "";
      const frames = await loadFrames(`${url}.json`, `${url}.png`, size, problem, "gear sheet");
      setWhelpFrames(gearStoreKey(drawingId, stageId, direction), frames);
    }),
  );
}
