// What the art previewer (preview.html) can show, and its zoom (Art previewer, REQ-PREV-2, REQ-PREV-4). Pure functions with no Phaser import.
import { ENEMY_TYPES, EnemyType } from "../config/enemy-types";
import { SEXES, Sex, SEX_LABELS } from "../config/sex";
import { STAGES, StageDef } from "../config/stages";
import { WHELP_DRAWINGS } from "../config/whelp-art";
import { drawingFor } from "./whelpArt";
import { parseSheet, Sheet } from "./art-sheet";

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;

// A zoom is a whole number from 1 to 8; anything else is not a zoom.
export function isZoom(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= ZOOM_MIN && n <= ZOOM_MAX;
}

// An exported file the page found under art/: the JSON text, and the URL of the PNG beside it, or null when there is none.
export interface SheetFile {
  // The JSON's path, such as /art/example.json.
  path: string;
  json: string;
  pngUrl: string | null;
}

export type Subject =
  // One stage of one sex's whelp. `fallback` is true where the male drawing stands in for a female one.
  | { kind: "whelp"; id: string; label: string; sex: Sex; stageId: string; fallback: boolean }
  // All three stages side by side.
  | { kind: "stages"; id: string; label: string; sex: Sex }
  | { kind: "monster"; id: string; label: string; type: EnemyType }
  // An exported sheet. `sheet` and `pngUrl` are set when it loaded; `error` says why it did not.
  | { kind: "sheet"; id: string; label: string; path: string; sheet?: Sheet; pngUrl?: string; error?: string };

export function listSubjects(files: readonly SheetFile[] = [], stages: readonly StageDef[] = STAGES, enemies: readonly EnemyType[] = ENEMY_TYPES): Subject[] {
  const out: Subject[] = [];
  for (const sex of SEXES) {
    out.push({ kind: "stages", id: `stages:${sex}`, label: `Whelp, all stages (${SEX_LABELS[sex].toLowerCase()})`, sex });
  }
  for (const stage of stages) {
    for (const sex of SEXES) {
      const fallback = WHELP_DRAWINGS[sex]?.[stage.id] === undefined;
      const note = fallback ? ", male drawing" : "";
      out.push({ kind: "whelp", id: `whelp:${stage.id}:${sex}`, label: `${stage.name} (${SEX_LABELS[sex].toLowerCase()}${note})`, sex, stageId: stage.id, fallback });
    }
  }
  for (const type of enemies) {
    out.push({ kind: "monster", id: `monster:${type.id}`, label: `Monster: ${type.name}`, type });
  }
  for (const file of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    const id = `sheet:${file.path}`;
    const label = `Sheet: ${file.path.replace(/^\/?art\//, "")}`;
    const parsed = parseSheet(file.json);
    if (!parsed.ok) {
      out.push({ kind: "sheet", id, label, path: file.path, error: parsed.error });
    } else if (file.pngUrl === null) {
      out.push({ kind: "sheet", id, label, path: file.path, error: `No matching .png beside ${file.path}.` });
    } else {
      out.push({ kind: "sheet", id, label, path: file.path, sheet: parsed.sheet, pngUrl: file.pngUrl });
    }
  }
  return out;
}

// The drawing id a whelp subject uses, so a page can name it (the male one where a female is missing).
export function subjectDrawingId(s: Extract<Subject, { kind: "whelp" }>): string {
  return drawingFor(s.sex, s.stageId).id;
}
