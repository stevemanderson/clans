// Checks for the Trial table and its startup check (Academy and Trials 07, REQ-81; Academy and Trials 09, REQ-84),
// and goal progress, completion and the completed mark (Academy and Trials 10, REQ-85, REQ-87, REQ-97).
// Run with `npm test`. Pure state and config only, so no Phaser is loaded.
import type { MapDef } from "../src/config/maps";
import { BRUTE_DEN, TrialDef, HAND_TRIALS, TRIALS, TRAINING_GROUND } from "../src/config/trials";
import { goalProgress, markCompleted, trialComplete, trialDefeats, trialRowName, validateTrials } from "../src/state/trials";
import { findEnemyType } from "../src/state/enemy-types";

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

// The shipped table.
check("the shipped Trial table passes its startup check", errorOf(() => validateTrials()) === null, errorOf(() => validateTrials()) ?? "");
check("the first Trial is the training ground", TRIALS[0].id === "training-ground");
check("every Trial has a name and a description", TRIALS.every((t) => t.name.trim() && t.description.trim()));
check("the training ground's goal is defeat all monsters", TRIALS[0].goals.join() === "defeat-all-monsters");
check("the training ground gives reward items (REQ-91)", TRIALS[0].rewardItems.length > 0);
check("the training ground has no boss", TRIALS[0].boss === undefined);
check("the training ground keeps its four monsters", TRAINING_GROUND.creatureSpawns.length === 4);
check("the training ground keeps its 80 by 60 size", TRAINING_GROUND.cols === 80 && TRAINING_GROUND.rows === 60);
check("a Trial's map has no gate, so whelps respawn at the start tile (REQ-88)", TRAINING_GROUND.respawn === undefined);

// A small 7 by 7 Trial used only by this test: start top-left, one blob bottom-right, one wall in the middle.
const SMALL_MAP: MapDef = {
  name: "test map",
  cols: 7,
  rows: 7,
  obstacles: [{ kind: "wall", col: 3, row: 3 }],
  start: { col: 1, row: 1 },
  creatureSpawns: [{ col: 5, row: 5, type: "blob" }],
  safe: false,
};
const GOOD: TrialDef = {
  id: "test-trial",
  name: "Test trial",
  description: "Only for tests.",
  map: SMALL_MAP,
  goals: ["defeat-all-monsters"],
  rewardItems: [{ item: "whelp-scale", count: 2 }],
};
check("the small test Trial passes", errorOf(() => validateTrials([GOOD])) === null, errorOf(() => validateTrials([GOOD])) ?? "");
check(
  "a Trial with a boss and the defeat-the-boss goal passes",
  errorOf(() => validateTrials([{ ...GOOD, boss: { col: 1, row: 5, type: "blob" }, goals: ["defeat-the-boss"] }])) === null,
);

// Each bad case throws, and the message names the Trial and the problem.
function bad(name: string, trial: TrialDef, mentions: string): void {
  const message = errorOf(() => validateTrials([trial]));
  check(`${name} throws`, message !== null);
  check(`${name}: the error names the Trial`, (message ?? "").includes(`"${trial.id}"`), message ?? "no error");
  check(`${name}: the error names the problem`, (message ?? "").includes(mentions), message ?? "no error");
}

function withSpawns(spawns: MapDef["creatureSpawns"], obstacles: MapDef["obstacles"] = SMALL_MAP.obstacles): TrialDef {
  return { ...GOOD, map: { ...SMALL_MAP, obstacles, creatureSpawns: spawns } };
}

bad("an unknown enemy type", withSpawns([{ col: 5, row: 5, type: "nope" }]), '"nope"');
bad("a spawn on an obstacle", withSpawns([{ col: 3, row: 3, type: "blob" }]), "on an obstacle");
bad("a spawn off the map", withSpawns([{ col: 7, row: 2, type: "blob" }]), "outside");
// A wall closing off the bottom-right corner, with the spawn inside it.
bad(
  "an unreachable spawn",
  withSpawns(
    [{ col: 5, row: 5, type: "blob" }],
    [
      { kind: "wall", col: 4, row: 4 },
      { kind: "wall", col: 5, row: 4 },
      { kind: "wall", col: 6, row: 4 },
      { kind: "wall", col: 4, row: 5 },
      { kind: "wall", col: 4, row: 6 },
    ],
  ),
  "cannot be reached",
);
bad("no goals", { ...GOOD, goals: [] }, "no goals");
bad("an unknown goal type", { ...GOOD, goals: ["win" as never] }, '"win"');
bad("defeat-the-boss without a boss", { ...GOOD, goals: ["defeat-the-boss"] }, "boss");
bad("defeat-all-monsters with nothing to defeat", withSpawns([]), "at least one monster");
check(
  "defeat-all-monsters with only a boss passes",
  errorOf(() => validateTrials([{ ...withSpawns([]), boss: { col: 5, row: 5, type: "blob" } }])) === null,
);
bad("an unknown boss enemy type", { ...GOOD, boss: { col: 1, row: 5, type: "nope" } }, '"nope"');
bad("a boss on an obstacle", { ...GOOD, boss: { col: 3, row: 3, type: "blob" } }, "on an obstacle");
bad("a boss on a monster's tile", { ...GOOD, boss: { col: 5, row: 5, type: "blob" } }, "listed twice");
bad("an unknown reward item", { ...GOOD, rewardItems: [{ item: "nope", count: 1 }] }, '"nope"');
bad("an unknown shop restock item", { ...GOOD, shopRestock: { gold: 0, items: [{ item: "nope", count: 1 }] } }, '"nope"');
bad("a shop restock count of zero", { ...GOOD, shopRestock: { gold: 0, items: [{ item: "sword", count: 0 }] } }, "count");
bad("a negative shop restock gold", { ...GOOD, shopRestock: { gold: -1, items: [] } }, "restock gold");
bad("a fractional shop restock gold", { ...GOOD, shopRestock: { gold: 1.5, items: [] } }, "restock gold");
check("a Trial with a good restock passes", errorOf(() => validateTrials([{ ...GOOD, shopRestock: { gold: 5, items: [{ item: "sword", count: 1 }] } }])) === null);
check("the shipped Trials each restock the shop", HAND_TRIALS.every((t) => t.shopRestock !== undefined && t.shopRestock.gold > 0));
bad("a reward count of zero", { ...GOOD, rewardItems: [{ item: "whelp-scale", count: 0 }] }, "count");
bad("a safe map", { ...GOOD, map: { ...SMALL_MAP, creatureSpawns: [], safe: true } }, "safe");
bad("a Trial map with a respawn tile", { ...GOOD, map: { ...SMALL_MAP, respawn: { col: 1, row: 2 } } }, "respawn");
bad("a goal listed twice", { ...GOOD, goals: ["defeat-all-monsters", "defeat-all-monsters"] }, "listed twice");
bad("no name", { ...GOOD, name: " " }, "no name");
bad("no description", { ...GOOD, description: "" }, "no description");

// Table-level cases.
{
  const message = errorOf(() => validateTrials([GOOD, { ...GOOD, name: "Other" }]));
  check("a duplicate Trial id throws", message !== null);
  check("the error names the duplicate id", (message ?? "").includes('"test-trial"'), message ?? "no error");
}
check("an empty Trials list throws", errorOf(() => validateTrials([])) !== null);
{
  const message = errorOf(() => validateTrials([GOOD, { ...GOOD, id: "second", goals: [] }]));
  check("a bad second entry is named, not the first", (message ?? "").includes('"second"'), message ?? "no error");
}

// REQ-85: the first two Trials are the samples. The second has its own map, a boss and the defeat-the-boss goal. Five more follow.
check("seven Trials ship: the two samples and five more", HAND_TRIALS.length === 7 && TRIALS[0].id === "training-ground" && TRIALS[1].id === "brute-den", `${HAND_TRIALS.length}`);
{
  const den = TRIALS[1];
  check("the second Trial plays its own map", den.map === BRUTE_DEN && den.map !== TRAINING_GROUND);
  check("the second Trial has a boss", den.boss !== undefined);
  check("the second Trial's boss is the Brute", den.boss?.type === "brute");
  check("the boss is drawn in its own colour", findEnemyType(den.boss!.type).color !== findEnemyType("blob").color);
  check("the second Trial has a few monsters too", den.map.creatureSpawns.length > 0);
  check("the second Trial's goal is defeat the boss", den.goals.join() === "defeat-the-boss");
}

// REQ-87: each goal type's progress and completion.
{
  const none = goalProgress(["defeat-all-monsters"], { monsters: [false, false, false, false], boss: null });
  check("the training ground starts at Monsters 0 / 4", none[0].text === "Monsters 0 / 4", none[0].text);
  check("no monsters down is not complete", !trialComplete(none));
  const three = goalProgress(["defeat-all-monsters"], { monsters: [true, true, false, true], boss: null });
  check("the count goes up with each defeat", three[0].text === "Monsters 3 / 4", three[0].text);
  check("three of four is not complete", !trialComplete(three));
  const all = goalProgress(["defeat-all-monsters"], { monsters: [true, true, true, true], boss: null });
  check("4 / 4 meets defeat-all-monsters", all[0].met && all[0].text === "Monsters 4 / 4", all[0].text);
  check("4 / 4 completes the Trial", trialComplete(all));

  const withBoss = goalProgress(["defeat-all-monsters"], { monsters: [true, true], boss: false });
  check("defeat-all-monsters counts the boss", withBoss[0].text === "Monsters 2 / 3", withBoss[0].text);
  check("the boss still up keeps defeat-all-monsters unmet", !withBoss[0].met);

  const bossUp = goalProgress(["defeat-the-boss"], { monsters: [false, false, false], boss: false });
  check("defeat-the-boss reads not defeated while the boss stands", bossUp[0].text === "Boss: not defeated", bossUp[0].text);
  check("the boss standing is not complete", !trialComplete(bossUp));
  const bossDown = goalProgress(["defeat-the-boss"], { monsters: [false, true, false], boss: true });
  check("defeat-the-boss reads defeated once it falls", bossDown[0].text === "Boss: defeated", bossDown[0].text);
  check("the boss down completes the Trial while other monsters stand", trialComplete(bossDown));
  check("defeat-the-boss with no boss is never met", !goalProgress(["defeat-the-boss"], { monsters: [true], boss: null })[0].met);

  // A Trial with both goals completes only once both are met.
  const both = ["defeat-all-monsters", "defeat-the-boss"] as const;
  const onlyBoss = goalProgress(both, { monsters: [false, true], boss: true });
  check("both goals: one line per goal, in goal order", onlyBoss.length === 2 && onlyBoss[0].goal === "defeat-all-monsters" && onlyBoss[1].goal === "defeat-the-boss");
  check("both goals: the boss alone is not enough", !trialComplete(onlyBoss));
  const onlyMonsters = goalProgress(both, { monsters: [true, true], boss: false });
  check("both goals: the monsters alone are not enough", !trialComplete(onlyMonsters));
  // Edge case: the last monster and the boss fall in the same frame. One check after the frame sees both down.
  const sameFrame = goalProgress(both, { monsters: [true, true], boss: true });
  check("both goals: the last monster and the boss in the same frame complete it", trialComplete(sameFrame));
  check("no goals is never complete", !trialComplete([]));
}

// REQ-87: the scene's per-creature flags split into monsters and boss. The boss spawns last.
{
  const noBoss = trialDefeats(TRIALS[0], [true, false, true, false]);
  check("a Trial with no boss has no boss flag", noBoss.boss === null && noBoss.monsters.length === 4);
  const den = trialDefeats(TRIALS[1], [false, false, false, true]);
  check("the boss is the last creature", den.boss === true && den.monsters.length === 3 && den.monsters.every((d) => !d));
  const counted = goalProgress(["defeat-all-monsters"], trialDefeats(TRIALS[1], [true, true, true, false]));
  check("the boss is counted under defeat-all-monsters", counted[0].text === "Monsters 3 / 4" && !counted[0].met, counted[0].text);
}

// REQ-97: the completed set and the select menu's mark.
{
  const empty: ReadonlySet<string> = new Set();
  const once = markCompleted(empty, "training-ground");
  check("completing a Trial adds it to the set", once.has("training-ground"));
  check("the set passed in is unchanged", !empty.has("training-ground"));
  const twice = markCompleted(once, "training-ground");
  check("completing it again keeps one entry", twice.size === 1);
  check("an uncompleted Trial's row shows its plain name", trialRowName(TRIALS[0], empty) === TRIALS[0].name);
  const marked = trialRowName(TRIALS[0], once);
  check("a completed Trial's row is marked", marked !== TRIALS[0].name && marked.includes(TRIALS[0].name) && marked.includes("completed"), marked);
  check("only the completed Trial is marked", trialRowName(TRIALS[1], once) === TRIALS[1].name);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All trials checks passed");
