// Checks for the Brute's art (Brute art): its sheet, its art field and hitbox, and that its frames load and fit the Bestiary. Pure state only.
import { existsSync, readFileSync } from "node:fs";
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import { WHELP_WALK_FRAMES } from "../src/config/whelp-art";
import { hitboxOf, validateEnemyArt } from "../src/state/enemy-types";
import { monsterFrame, monsterSheetProblem } from "../src/state/monster-sheets";
import { portraitFor } from "../src/state/portrait";
import { loadShippedMonsterSheets, readPng } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const brute: EnemyType = ENEMY_TYPES.find((t) => t.id === "brute")!;

check("the source is committed", existsSync("art/monsters/brute.aseprite"));
check("the export's json and png exist", existsSync("public/art/monsters/brute.json") && existsSync("public/art/monsters/brute.png"));
const json = JSON.parse(readFileSync("public/art/monsters/brute.json", "utf8"));
check("the sheet is 4 frames of 64 by 64", monsterSheetProblem("brute", json, 64) === "");
const png = readPng("public/art/monsters/brute.png");
check("the picture is 4 frames wide and 1 tall", png.width === 64 * WHELP_WALK_FRAMES && png.height === 64);
check("a wrong frame size names the monster file", /art\/monsters\/brute\.json/.test(monsterSheetProblem("brute", json, 48)));

check("the brute names its sheet and size", brute.art?.sheet === "brute" && brute.art.size === 64 && brute.art.walkFramePx > 0);
check("it keeps its stats, its pike and its colour", brute.maxHp === 30 && brute.weapon === "pike" && brute.color === 0xb04ad8);
check("its hitbox is 24 px, inside its art", hitboxOf(brute) === 24 && hitboxOf(brute) <= brute.art!.size);
check("the shipped types validate", (() => { try { ENEMY_TYPES.forEach(validateEnemyArt); return true; } catch { return false; } })());

loadShippedMonsterSheets();
const f = monsterFrame(brute, 0);
check("its frames are 64 px", f?.size === 64);
const cell = { width: 75, height: 75 };
const seen = portraitFor(brute, new Set(["brute"]), cell);
check("a seen Brute is drawn from its art, not the placeholder", !seen.unseen && seen.rects.length > 20 && seen.rects.some((r) => r.color !== brute.color));
check("every rectangle is inside the cell", seen.rects.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= cell.width && r.y + r.height <= cell.height));

console.log(failures === 0 ? "All brute art checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
