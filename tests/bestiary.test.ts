// Checks for the enemy type table and the Bestiary text (PRD 12): one blob entry, spawns that name a known type, and the stats creatures take from it.
// Run with `npm test`. Pure state and config only, so no Phaser is loaded.
import { ENEMY_TYPES, EnemyType } from "../src/config/enemy-types";
import { CREATURE_SPAWNS } from "../src/config/creature";
import { TRAINING_GROUND_OBSTACLES } from "../src/config/training-ground";
import { TRAINING_GROUND } from "../src/config/trials";
import { createCreatureState, validateCreatureSpawns } from "../src/state/creature";
import { bestiaryLines, findEnemyType, markSeen, UNSEEN_TEXT, validateEnemyTypes } from "../src/state/enemy-types";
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

const grid = { cols: TRAINING_GROUND.cols, rows: TRAINING_GROUND.rows };
const whelpSpawn = TRAINING_GROUND.start;
const blocked = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
// Every type seen, for the checks of what a seen entry shows (PRD 12).
const ALL_SEEN: ReadonlySet<string> = new Set(ENEMY_TYPES.map((t) => t.id));
const noop = (): { x: number; y: number } => ({ x: 0, y: 0 });

// The table holds the blob, with its current values (REQ-37), then the boss (Academy and Trials 10, REQ-85).
{
  check("the enemy type table holds ten entries", ENEMY_TYPES.length === 10, `count ${ENEMY_TYPES.length}`);
  const boss = ENEMY_TYPES[1];
  check("the second entry is the Brute boss", boss.id === "brute" && boss.name === "Brute", `${boss.id} / ${boss.name}`);
  check("the boss has its own colour", boss.color !== undefined && boss.color !== ENEMY_TYPES[0].color);
  check("the Bestiary lists the boss", bestiaryLines(ENEMY_TYPES, ALL_SEEN).includes("Brute"));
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
  const spawnMessage = errorOf(() => validateCreatureSpawns(bad, grid, whelpSpawn, blocked, TRAINING_GROUND.name));
  check("a spawn with an unknown type fails the startup check", spawnMessage !== null);
  check("the startup error names the unknown type", (spawnMessage ?? "").includes('"ghoul"'), spawnMessage ?? "no error");

  check(
    "every configured creature spawn names a known type and passes the startup check",
    errorOf(() => validateCreatureSpawns(CREATURE_SPAWNS, grid, whelpSpawn, blocked, TRAINING_GROUND.name)) === null,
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
  const lines = bestiaryLines(ENEMY_TYPES, ALL_SEEN);
  const text = lines.join("\n");
  check("the Bestiary shows the blob's name", lines[0] === "Blob", `first line "${lines[0]}"`);
  check("the Bestiary shows Max HP 6", /Max HP\s+6$/m.test(text), text);
  check("the Bestiary shows contact damage 1", /Contact damage\s+1$/m.test(text), text);
  check("the Bestiary shows speed as roam and chase", /Speed\s+20 roam \/ 40 chase$/m.test(text), text);

  check("the type table has unique ids", errorOf(() => validateEnemyTypes(ENEMY_TYPES)) === null);
  const dupMessage = errorOf(() => validateEnemyTypes([ENEMY_TYPES[0], { ...ENEMY_TYPES[0], name: "Copy" }]));
  check("a duplicate type id fails the startup check", (dupMessage ?? "").includes('"blob"') && (dupMessage ?? "").includes("listed twice"), dupMessage ?? "no error");

  const two = bestiaryLines([ENEMY_TYPES[0], { ...ENEMY_TYPES[0], id: "x", name: "Other" }], new Set(["blob", "x"]));
  check("two types are listed in order, separated by a blank line", two.indexOf("Other") === two.indexOf("") + 1 && two[0] === "Blob", two.join(" | "));
}

// PRD 12b: an unseen type shows "???" for its name and every stat, in the same rows as a seen one (REQ-100); a defeat
// adds its type to the group's record once (REQ-99, REQ-101).
{
  const none: ReadonlySet<string> = new Set();
  const unseen = bestiaryLines(ENEMY_TYPES, none);
  const unseenText = unseen.join("\n");
  check("a new game's record is empty, so the first entry reads ???", unseen[0] === UNSEEN_TEXT, unseen[0]);
  check("an unseen entry shows no name", !unseenText.includes("Blob") && !unseenText.includes("Brute"), unseenText);
  check("an unseen entry shows no stats", !/\d/.test(unseenText), unseenText);
  check(
    "an unseen entry keeps the stat rows, each reading ???",
    /Max HP\s+\?\?\?$/m.test(unseenText) && /Contact damage\s+\?\?\?$/m.test(unseenText) && /Speed\s+\?\?\?$/m.test(unseenText),
    unseenText,
  );
  check("revealing a type does not change the tab's height", unseen.length === bestiaryLines(ENEMY_TYPES, ALL_SEEN).length);
  check("the only type in the table still shows ??? with no defeats", bestiaryLines([ENEMY_TYPES[0]], none)[0] === UNSEEN_TEXT);

  const afterBlob = markSeen(none, "blob");
  const blobLines = bestiaryLines(ENEMY_TYPES, afterBlob);
  const blobText = blobLines.join("\n");
  check("a blob defeat reveals the blob", blobLines[0] === "Blob", blobLines[0]);
  check("the revealed blob shows its stats", /Max HP\s+6$/m.test(blobText) && /Speed\s+20 roam \/ 40 chase$/m.test(blobText), blobText);
  check("the brute stays ??? after a blob defeat", !blobText.includes("Brute") && blobLines.includes(UNSEEN_TEXT), blobText);
  check("marking a type does not change the set passed in", none.size === 0);
  check("a second blob defeat changes nothing", markSeen(afterBlob, "blob") === afterBlob);
  check("the record is kept by type id, so a renamed type stays seen", bestiaryLines([{ ...ENEMY_TYPES[0], name: "Goo" }], afterBlob)[0] === "Goo");
  bestiaryLines(ENEMY_TYPES, afterBlob);
  check("viewing the Bestiary never marks a type seen", afterBlob.size === 1 && !afterBlob.has("brute"));
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All bestiary checks passed");
