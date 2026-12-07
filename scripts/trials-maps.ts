// Reads maps/ for the importer: used by the import script and by the test that checks the committed output.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { HAND_TRIALS } from "../src/config/trials";
import { importTiled, ImportResult } from "../src/state/tiled-import";

export const MAPS_DIR = "maps";
export const OUTPUT = "src/config/trials-imported.ts";

// Run from the project root.
export function importMapsDir(): ImportResult {
  const names = readdirSync(MAPS_DIR).sort();
  const files = names.filter((n) => n.endsWith(".tmj")).map((n) => ({ file: `${MAPS_DIR}/${n}`, text: readFileSync(join(MAPS_DIR, n), "utf8") }));
  const readTileset = (source: string): string | null => {
    const path = resolve(MAPS_DIR, source);
    return existsSync(path) ? readFileSync(path, "utf8") : null;
  };
  const result = importTiled(files, readTileset, HAND_TRIALS.map((t) => t.id));
  // Tiled's default format is .tmx, which would otherwise be skipped without a word.
  const xml = names.filter((n) => n.endsWith(".tmx")).map((n) => `${MAPS_DIR}/${n}: save it as a .tmj instead (File > Save As, "JSON map files"), then delete the .tmx.`);
  return xml.length === 0 ? result : { trials: [], errors: [...result.errors, ...xml] };
}
