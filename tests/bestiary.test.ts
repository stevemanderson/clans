// Checks for the enemy type table and the Bestiary text (PRD 12): one blob entry, spawns that name a known type, and the stats creatures take from it.
// Run with `npm test`. Pure state and config only, so no Phaser is loaded.
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import { CREATURE_SPAWNS } from "../src/config/creature";
import { MAP_COLS, MAP_ROWS } from "../src/config/map";
import { TRAINING_GROUND_OBSTACLES } from "../src/config/training-ground";
import { WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "../src/config/whelp";
import { createCreatureState, validateCreatureSpawns } from "../src/state/creature";
import { bestiaryLines, findEnemyType, validateEnemyTypes } from "../src/state/enemy-types";
import { createBlockedTiles } from "../src/state/obstacles";
import { stepCreature } from "../src/state/creature";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// The error message thrown by fn, or null if it did not throw.
function errorOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

const grid = { cols: MAP_COLS, rows: MAP_ROWS };
const whelpSpawn = { col: WHELP_SPAWN_COL, row: WHELP_SPAWN_ROW };
const blocked = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
const noop = (): { x: number; y: number } => ({ x: 0, y: 0 });

// The table holds one entry, the blob, with its current values (REQ-37).
{
  check("the enemy type table holds one entry", ENEMY_TYPES.length === 1, `count ${ENEMY_TYPES.length}`);
  const blob = ENEMY_TYPES[0];
  check("the entry is the Blob", blob.id === "blob" && blob.name === "Blob", `${blob.id} / ${blob.name}`);
  check(
    "the Blob has Max HP 6, contact damage 1, roam speed 20 and chase speed 40",
    blob.maxHp === 6 && blob.contactDamage === 1 && blob.roamSpeed === 20 && blob.chaseSpeed === 40,
    `HP ${blob.maxHp}, damage ${blob.contactDamage}, roam ${blob.roamSpeed}, chase ${blob.chaseSpeed}`,
  );
}

// A spawn names a known type, and an unknown name fails at startup with the name in the message (REQ-38).
{
  const found = findEnemyType("blob");
  check("a known type id resolves to its entry", found === ENEMY_TYPES[0]);
  const message = errorOf(() => findEnemyType("ghoul"));
  check("an unknown type id throws", message !== null);
  check("the unknown type error names the type", (message ?? "").includes('"ghoul"'), message ?? "no error");

  const bad = [{ col: 30, row: 8, type: "ghoul" }];
  const spawnMessage = errorOf(() => validateCreatureSpawns(bad, grid, whelpSpawn, blocked));
  check("a spawn with an unknown type fails the startup check", spawnMessage !== null);
  check("the startup error names the unknown type", (spawnMessage ?? "").includes('"ghoul"'), spawnMessage ?? "no error");

  check(
    "every configured creature spawn names a known type and passes the startup check",
    errorOf(() => validateCreatureSpawns(CREATURE_SPAWNS, grid, whelpSpawn, blocked)) === null,
  );
}

// A creature takes its HP and speeds from its type (REQ-38).
{
  const tough: EnemyType = { id: "test", name: "Test", maxHp: 9, contactDamage: 2, roamSpeed: 5, chaseSpeed: 7 };
  const creature = createCreatureState({ x: 0, y: 0 }, tough, noop);
  check("a creature starts with its type's Max HP", creature.hp === 9, `HP ${creature.hp}`);
  check("a creature keeps a reference to its type", creature.type === tough);
  const blobCreature = createCreatureState({ x: 0, y: 0 }, findEnemyType("blob"), noop);
  check("a blob creature starts at 6 HP", blobCreature.hp === 6, `HP ${blobCreature.hp}`);

  // One step of 0.1 s (the longest step movement allows) shows the speed: roam speed while roaming, chase speed once engaged (REQ-38).
  const step = 0.1;
  const open = { bounds: { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 }, isBlocked: () => false, blockedTiles: new Set<string>(), pickTarget: () => ({ x: 500, y: 0 }) };
  const roaming = stepCreature({ ...createCreatureState({ x: 0, y: 0 }, tough, noop), target: { x: 500, y: 0 } }, { x: -900, y: 900 }, step, open).state;
  check("a creature roams at its type's roam speed", Math.abs(roaming.position.x - tough.roamSpeed * step) < 1e-9, `x ${roaming.position.x}`);
  const chasing = stepCreature({ ...createCreatureState({ x: 0, y: 0 }, tough, noop), mode: "engage" }, { x: 40, y: 0 }, step, open).state;
  check("a creature chases at its type's chase speed", Math.abs(chasing.position.x - tough.chaseSpeed * step) < 1e-9, `x ${chasing.position.x}`);
}

// The Bestiary lists each type with its name, Max HP, contact damage and both speeds (REQ-39).
{
  const lines = bestiaryLines(ENEMY_TYPES);
  const text = lines.join("\n");
  check("the Bestiary shows the blob's name", lines[0] === "Blob", `first line "${lines[0]}"`);
  check("the Bestiary shows Max HP 6", /Max HP\s+6$/m.test(text), text);
  check("the Bestiary shows contact damage 1", /Contact damage\s+1$/m.test(text), text);
  check("the Bestiary shows speed as roam and chase", /Speed\s+20 roam \/ 40 chase$/m.test(text), text);

  check("the type table has unique ids", errorOf(() => validateEnemyTypes(ENEMY_TYPES)) === null);
  const dupMessage = errorOf(() => validateEnemyTypes([ENEMY_TYPES[0], { ...ENEMY_TYPES[0], name: "Copy" }]));
  check("a duplicate type id fails the startup check", (dupMessage ?? "").includes('"blob"') && (dupMessage ?? "").includes("listed twice"), dupMessage ?? "no error");

  const two = bestiaryLines([ENEMY_TYPES[0], { ...ENEMY_TYPES[0], id: "x", name: "Other" }]);
  check("two types are listed in order, separated by a blank line", two.indexOf("Other") === two.indexOf("") + 1 && two[0] === "Blob", two.join(" | "));
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All bestiary checks passed");
