// Loads the whelp's sheets in the browser before the first scene (Whelp art 01, REQ-WA-2): each stage and direction's JSON is checked, its PNG is
// decoded to frames of RGBA bytes and put in the store (state/whelp-sheets.ts). A missing or wrong sheet rejects with a message naming the file.
import { requiredSheets, setMirroredFrames, setWhelpFrames, sheetProblem, sheetUrl } from "../state/whelp-sheets";
import { loadFrames } from "./loadSheet";

// Loads every sheet the game needs. `base` is the site root ("/" in the game).
export async function loadWhelpSheets(base: string): Promise<void> {
  await Promise.all(
    requiredSheets().map(async ({ stem, size }) => {
      const frames = await loadFrames(sheetUrl(stem, "json", base), sheetUrl(stem, "png", base), size, (json) => sheetProblem(stem, json, size), "whelp sheet");
      setWhelpFrames(stem, frames);
    }),
  );
  setMirroredFrames();
}
