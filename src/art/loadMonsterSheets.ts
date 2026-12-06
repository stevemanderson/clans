// Loads the monsters' sheets in the browser before the first scene (Drupal art, REQ-DR-2), with the whelp's: each sheet an enemy type names is checked and
// decoded into the frame store (state/monster-sheets.ts). A missing or wrong one rejects with a message naming the file.
import { monsterSheetProblem, monsterSheetUrl, requiredMonsterSheets, setMonsterFrames } from "../state/monster-sheets";
import { loadFrames } from "./loadSheet";

export async function loadMonsterSheets(base: string): Promise<void> {
  await Promise.all(
    requiredMonsterSheets().map(async ({ sheet, size }) => {
      const frames = await loadFrames(monsterSheetUrl(sheet, "json", base), monsterSheetUrl(sheet, "png", base), size, (json) => monsterSheetProblem(sheet, json, size), "monster sheet");
      setMonsterFrames(sheet, frames);
    }),
  );
}
