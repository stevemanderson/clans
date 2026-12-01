// Checks for the Trial table and its startup check (Academy and Trials 07, REQ-81; Academy and Trials 09, REQ-84).
// Run with `npm test`. Pure state and config only, so no Phaser is loaded.
import type { MapDef } from "../src/config/maps";
import { TrialDef, TRIALS, TRAINING_GROUND } from "../src/config/trials";
import { validateTrials } from "../src/state/trials";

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
check("the training ground has no reward items yet", TRIALS[0].rewardItems.length === 0);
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
bad("an unknown boss enemy type", { ...GOOD, boss: { col: 1, row: 5, type: "nope" } }, '"nope"');
bad("a boss on an obstacle", { ...GOOD, boss: { col: 3, row: 3, type: "blob" } }, "on an obstacle");
bad("a boss on a monster's tile", { ...GOOD, boss: { col: 5, row: 5, type: "blob" } }, "listed twice");
bad("an unknown reward item", { ...GOOD, rewardItems: [{ item: "nope", count: 1 }] }, '"nope"');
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

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All trials checks passed");
