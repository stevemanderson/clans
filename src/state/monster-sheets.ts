// The monsters' loaded sheets (Drupal art, REQ-DR-1, REQ-DR-2). No Phaser import. A monster's sheet is a row of WHELP_WALK_FRAMES square frames in
// `public/art/monsters/<sheet>.png` with its Aseprite JSON beside it; the frames are kept in the same store as the whelp's (state/whelp-sheets.ts), by
// the sheet's name, which the whelp's stems ("welp-walk-down") never equal.
import type { EnemyType } from "../config/enemy-types";
import { ENEMY_TYPES } from "../config/enemy-types";
import { WHELP_WALK_FRAMES } from "../config/whelp-art";
import { setWhelpFrames, sheetProblem, storedFrame, WhelpFrame } from "./whelp-sheets";

export const MONSTER_SHEET_DIR = "art/monsters";
export const MONSTER_WALK_FRAMES = WHELP_WALK_FRAMES;

// Every sheet the types name, once each, with the side its frames must have.
export function requiredMonsterSheets(types: readonly EnemyType[] = ENEMY_TYPES): { sheet: string; size: number }[] {
  const out: { sheet: string; size: number }[] = [];
  for (const t of types) {
    if (t.art && !out.some((o) => o.sheet === t.art!.sheet)) {
      out.push({ sheet: t.art.sheet, size: t.art.size });
    }
  }
  return out;
}

export function monsterSheetUrl(sheet: string, extension: "json" | "png", base = ""): string {
  return `${base}${MONSTER_SHEET_DIR}/${sheet}.${extension}`;
}

export function monsterSheetProblem(sheet: string, json: unknown, size: number): string {
  return sheetProblem(sheet, json, size, MONSTER_SHEET_DIR);
}

export function setMonsterFrames(sheet: string, frames: readonly WhelpFrame[]): void {
  setWhelpFrames(sheet, frames);
}

// One frame of a type's sheet, or null when the type has no art or the sheet is not loaded.
export function monsterFrame(type: EnemyType, frame: number): WhelpFrame | null {
  return type.art ? storedFrame(type.art.sheet, frame) ?? null : null;
}
