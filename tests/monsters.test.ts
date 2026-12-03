// Checks for the designer's eight monsters (Monster abilities 02, REQ-MA-10 to REQ-MA-14): the table, their colours, their
// abilities, their places in the Trials and the Bestiary. Run with `npm test`. Pure state and config only, so no Phaser is loaded.
import { readFileSync } from "node:fs";
import { EFFECT_COLORS } from "../src/config/effects";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { CLANS } from "../src/config/clans";
import { WHELP_COLORS } from "../src/config/players";
import { TRIALS } from "../src/config/trials";
import { bestiaryLines, UNSEEN_TEXT, validateEnemyTypes } from "../src/state/enemy-types";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const NEW = ["drupal", "chack", "gaul", "floss", "crackle", "vazeen", "dexin", "tolpead"];
const NAMES = ["Drupal", "Chack", "Gaul", "Floss", "Crackle", "Vazeen", "Dexin", "Tolpead"];
const type = (id: string) => ENEMY_TYPES.find((t) => t.id === id)!;

// REQ-MA-10, REQ-MA-13: the entries.
{
  check("the table holds blob, brute and the eight, in that order", ENEMY_TYPES.map((t) => t.id).join() === ["blob", "brute", ...NEW].join());
  check("each has its Bestiary name as drawn", NEW.every((id, i) => type(id).name === NAMES[i]));
  check("the table validates", (() => { try { validateEnemyTypes(); return true; } catch { return false; } })());
  check("each has positive HP and speeds", NEW.every((id) => type(id).maxHp > 0 && type(id).roamSpeed > 0 && type(id).chaseSpeed > 0));
  check("none is armed or armoured, so none needs new behaviour", NEW.every((id) => type(id).weapon === undefined && type(id).armour === undefined));
}

// REQ-MA-10: colours, told apart from every other creature, whelp, effect and clan colour as the clan colour tests do (>= 60).
{
  const rgb = (c: number): number[] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const apart = (a: number, b: number): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  const BLOB_BODY = 0x3fb8a0; // the default blob colour, entities/Creature.ts BODY_COLOR
  const others: [string, number][] = [
    ["blob", BLOB_BODY],
    ["brute", type("brute").color!],
    ...WHELP_COLORS.map((c, i): [string, number] => [`join colour ${i + 1}`, c]),
    ...Object.entries(EFFECT_COLORS).map(([k, c]): [string, number] => [`${k} tint`, c]),
    ...CLANS.flatMap((c): [string, number][] => [[`${c.name}'s colour`, c.color], [`${c.name}'s marking`, c.marking]]),
  ];
  for (const id of NEW) {
    const own = type(id).color;
    check(`${type(id).name} has a colour`, own !== undefined);
    const worst = Math.min(...others.map(([, c]) => apart(own!, c)));
    check(`${type(id).name} is told apart from every other colour`, worst >= 60, `${Math.round(worst)}`);
    const twin = NEW.filter((o) => o !== id).find((o) => apart(own!, type(o).color!) < 60);
    check(`${type(id).name} is told apart from the other seven`, twin === undefined, twin ?? "");
  }
}

// REQ-MA-11: abilities.
{
  const kinds = (id: string): string => (type(id).reactive ?? []).map((a) => a.kind + (a.effect ? `:${a.effect}` : "")).join();
  check("Drupal has Prismatic (freeze)", kinds("drupal") === "prismatic:freeze");
  check("Chack has Counteract", kinds("chack") === "counteract");
  check("Vazeen has Counteract", kinds("vazeen") === "counteract");
  check("Tolpead has Recoil", kinds("tolpead") === "recoil");
  check("Crackle has Recoil", kinds("crackle") === "recoil");
  check("Gaul, Floss and Dexin have none yet", ["gaul", "floss", "dexin"].every((id) => type(id).reactive === undefined));
}

// REQ-MA-12: every type is in at least one Trial map, mixed with blobs.
{
  for (const id of NEW) {
    const homes = TRIALS.filter((t) => t.map.creatureSpawns.some((s) => s.type === id) || t.boss?.type === id);
    check(`${type(id).name} appears in a Trial`, homes.length > 0, homes.map((t) => t.id).join());
    check(`${type(id).name}'s Trial also has blobs`, homes.every((t) => t.map.creatureSpawns.some((s) => s.type === "blob")));
  }
}

// REQ-MA-13: the diff adds no creature behaviour: the creature rules do not name a monster.
{
  const src = ["src/state/creature.ts", "src/state/enemy-attack.ts", "src/scenes/AcademyScene.ts"].map((f) => readFileSync(f, "utf8")).join("\n");
  check("no creature code names one of the eight", !NEW.some((id) => new RegExp(`["'\`]${id}["'\`]`).test(src)));
}

// REQ-MA-14: the Bestiary.
{
  const all = bestiaryLines(ENEMY_TYPES, new Set(ENEMY_TYPES.map((t) => t.id)));
  const heads = all.filter((l) => l !== "" && !l.startsWith(" "));
  check("a seen Bestiary lists all ten in table order", heads.join() === ["Blob", "Brute", ...NAMES].join(), heads.join());
  const none = bestiaryLines(ENEMY_TYPES, new Set());
  const unseenHeads = none.filter((l) => l !== "" && !l.startsWith(" "));
  check("an unseen Bestiary reads ??? for all ten", unseenHeads.length === 10 && unseenHeads.every((l) => l === UNSEEN_TEXT));
  check("an unseen Bestiary names none of the eight", NAMES.every((n) => !none.join("\n").includes(n)));
  const some = bestiaryLines(ENEMY_TYPES, new Set(["drupal"])).join("\n");
  check("a seen Drupal lists its Prismatic line", some.includes("Drupal") && some.includes("Prismatic: puts a status effect on whoever hits it (freeze)"));
}

console.log(failures === 0 ? "All monster checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
