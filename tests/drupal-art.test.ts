// Checks for the Drupal's art (Drupal art): its sheet, the art field and its check, how a creature with art steps and flips, and the Bestiary portrait.
// Pure state only, so no Phaser is loaded.
import { existsSync, readFileSync } from "node:fs";
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import { CREATURE_SIZE } from "../src/config/creature";
import { WHELP_WALK_FRAMES } from "../src/config/whelp-art";
import { validateEnemyArt } from "../src/state/enemy-types";
import { monsterFrame, monsterSheetProblem, requiredMonsterSheets } from "../src/state/monster-sheets";
import { creatureStep, flippedFor, monsterSpriteKey, TELEPORT_PX } from "../src/state/creatureWalk";
import { walkFrame } from "../src/state/whelpWalk";
import { portraitFor, SILHOUETTE_COLOR } from "../src/state/portrait";
import { loadShippedMonsterSheets, readPng } from "./whelp-sheets-fixture";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const errorOf = (fn: () => void): string => {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};
const type = (id: string): EnemyType => ENEMY_TYPES.find((t) => t.id === id)!;
const drupal = type("drupal");

// REQ-DR-1: the files.
{
  check("the source is committed", existsSync("art/monsters/drupal.aseprite"));
  check("the export's json and png exist", existsSync("public/art/monsters/drupal.json") && existsSync("public/art/monsters/drupal.png"));
  const json = JSON.parse(readFileSync("public/art/monsters/drupal.json", "utf8"));
  check("the sheet is 4 frames of 48 by 48", monsterSheetProblem("drupal", json, 48) === "");
  const png = readPng("public/art/monsters/drupal.png");
  check("the picture is 4 frames wide and 1 tall", png.width === 48 * WHELP_WALK_FRAMES && png.height === 48);
  check("a wrong frame size names the monster file", /art\/monsters\/drupal\.json/.test(monsterSheetProblem("drupal", json, 32)));
}

// REQ-DR-2: the art field and its check; only the Drupal has art.
{
  check("the drupal names its sheet and size", drupal.art?.sheet === "drupal" && drupal.art.size === 48 && drupal.art.walkFramePx > 0);
  check("no other type has art", ENEMY_TYPES.filter((t) => t.art).map((t) => t.id).join() === "drupal");
  check("the Brute keeps its placeholder", type("brute").art === undefined);
  check("one sheet is required, once", JSON.stringify(requiredMonsterSheets()) === JSON.stringify([{ sheet: "drupal", size: 48 }]));
  check("the same sheet named twice is required once", requiredMonsterSheets([drupal, { ...drupal, id: "drupal2" }]).length === 1);
  check("the shipped types validate", errorOf(() => ENEMY_TYPES.forEach(validateEnemyArt)) === "");
  const bad = (art: unknown): string => errorOf(() => validateEnemyArt({ ...drupal, art } as EnemyType));
  check("a sheet name with a path is refused, naming the type", /"drupal"/.test(bad({ sheet: "../x", size: 48, walkFramePx: 6 })));
  check("a fractional or zero size is refused", bad({ sheet: "drupal", size: 47.5, walkFramePx: 6 }) !== "" && bad({ sheet: "drupal", size: 0, walkFramePx: 6 }) !== "");
  check("a walk step of zero is refused", bad({ sheet: "drupal", size: 48, walkFramePx: 0 }) !== "");
  check("a type with no art passes", errorOf(() => validateEnemyArt(type("blob"))) === "");
}

// REQ-DR-3, REQ-DR-4: stepping and flipping.
{
  const step = (a: [number, number] | null, b: [number, number]) => creatureStep(a && { x: a[0], y: a[1] }, { x: b[0], y: b[1] });
  check("the first frame has no step", step(null, [10, 10]) === null);
  check("a creature that did not move has no step", step([10, 10], [10, 10]) === null);
  check("a small move is a step", JSON.stringify(step([10, 10], [10.5, 9.5])) === JSON.stringify({ x: 0.5, y: -0.5 }));
  check("a jump past a tile is a respawn, not a step", step([0, 0], [TELEPORT_PX + 1, 0]) === null && step([0, 0], [TELEPORT_PX, 0]) !== null);
  check("heading right flips the drawing, left does not", flippedFor(1, false) === true && flippedFor(-1, true) === false);
  check("straight up or down, or standing, keeps the last flip", flippedFor(0, true) === true && flippedFor(0, false) === false);
  const frames = [0, 1, 2, 3, 4].map((n) => walkFrame(n * drupal.art!.walkFramePx + 0.1, drupal.art!.walkFramePx));
  check("the drupal's walk steps through its four frames by its own step", frames.join(",") === "0,1,2,3,0", frames.join(","));
  check("each frame has its own texture key", new Set([0, 1, 2, 3].map((f) => monsterSpriteKey("drupal", f))).size === 4);
}

// The sheet's frames, and REQ-DR-7: the portrait.
{
  check("with no sheet loaded the portrait is the placeholder, and nothing throws", portraitFor(drupal, new Set(["drupal"]), { width: 51, height: 51 }).rects.length === 4);
  check("no frame is available before the sheet is loaded", monsterFrame(drupal, 0) === null);
  loadShippedMonsterSheets();
  check("the type's frames are 48 px", monsterFrame(drupal, 0)?.size === 48 && monsterFrame(type("blob"), 0) === null);
  const frames = [0, 1, 2, 3].map((i) => Array.from(monsterFrame(drupal, i)!.rgba).join(","));
  check("the walk's frames are not all the same", new Set(frames).size > 1);
  const cell = { width: 51, height: 51 };
  const seen = portraitFor(drupal, new Set(["drupal"]), cell);
  const unseen = portraitFor(drupal, new Set(), cell);
  check("a seen Drupal is drawn from its art, not the placeholder", !seen.unseen && seen.rects.length > 20 && !seen.rects.some((r) => r.color === drupal.color));
  check("every rectangle is inside the cell", seen.rects.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= cell.width && r.y + r.height <= cell.height));
  check("an unseen Drupal is the same shape, all in the silhouette colour", unseen.unseen && unseen.rects.length === seen.rects.length && unseen.rects.every((r, i) => r.color === SILHOUETTE_COLOR && r.x === seen.rects[i].x && r.y === seen.rects[i].y && r.width === seen.rects[i].width));
  check("the same ask gives the same portrait", portraitFor(drupal, new Set(["drupal"]), cell) === seen);
  check("a different cell gives a different size", portraitFor(drupal, new Set(["drupal"]), { width: 30, height: 30 }) !== seen);
  check("a type with no art is still the placeholder", portraitFor(type("blob"), new Set(["blob"]), cell).rects.length === 4);
  check("the portrait is bigger than the hitbox placeholder would be at this cell", Math.max(...seen.rects.map((r) => r.x + r.width)) - Math.min(...seen.rects.map((r) => r.x)) > CREATURE_SIZE);
}

console.log(failures === 0 ? "All drupal art checks passed" : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
