// Skill tree 01: what a Trial goal pays, earning it once per whelp, and the balance worked out from the Trial table. Run with `npm test`.
import { TrialDef, TRIALS } from "../src/config/trials";
import { createParty } from "../src/state/party";
import { earnTrialGoals, earnedPoints } from "../src/state/skillPoints";
import { runSummary } from "../src/state/trialRun";
import { validateTrials } from "../src/state/trials";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const gauntlet = TRIALS.find((t) => t.id === "brute-gauntlet")!;
const paying = (points: TrialDef["skillPoints"]): TrialDef => ({ ...gauntlet, skillPoints: points });

{
  const party = createParty(["keyboard", "pad0"]);
  check("REQ-TREE-3: a new whelp has no skill points", earnedPoints(party[0]) === 0);
  check("REQ-TREE-2: every whelp gains 1 for each goal", earnTrialGoals(party, gauntlet).join() === "2,2");
  check("REQ-TREE-2: a second completion pays nothing", earnTrialGoals(party, gauntlet).join() === "0,0" && earnedPoints(party[0]) === 2);
  const late = createParty(["keyboard"])[0];
  check("REQ-TREE-2: a whelp new to the Trial still earns beside one that has", earnTrialGoals([party[0], late], gauntlet).join() === "0,2");
  check("REQ-TREE-3: a changed amount reaches goals already earned", earnedPoints(party[0], [paying({ "defeat-the-boss": 5 })]) === 6);
  check("REQ-TREE-3: a Trial that has gone pays nothing", earnedPoints(party[0], []) === 0);
  check("REQ-TREE-3: a goal a Trial no longer has pays nothing", earnedPoints(party[0], [{ ...gauntlet, goals: ["defeat-the-boss"] }]) === 1);
}
check("REQ-TREE-1: a goal can pay more, or nothing", earnTrialGoals(createParty(["keyboard"]), paying({ "defeat-the-boss": 3, "defeat-all-monsters": 0 })).join() === "3");

const rejects = (points: TrialDef["skillPoints"]): boolean => {
  try {
    validateTrials([paying(points)]);
    return false;
  } catch (e) {
    return (e as Error).message.includes(gauntlet.id);
  }
};
check("REQ-TREE-1: a negative or fractional amount fails the check", rejects({ "defeat-the-boss": -1 }) && rejects({ "defeat-the-boss": 1.5 }));
check("an id too long to save an earned goal under fails the check", (() => { try { validateTrials([{ ...gauntlet, id: "x".repeat(200) }]); return false; } catch { return true; } })());
check("REQ-TREE-1: points for a goal the Trial lacks fail the check", (() => { try { validateTrials([{ ...gauntlet, goals: ["defeat-the-boss"], skillPoints: { "defeat-all-monsters": 1 } }]); return false; } catch { return true; } })());

{
  const done = runSummary("T", "complete", 0, [10, 0], [], false, [2, 0]);
  check("REQ-TREE-2: the results screen shows the points gained, and nothing for none", done.players.join("|") === "Player 1  +10 XP  +2 SP|Player 2  +0 XP", done.players.join("|"));
  check("a failed run shows none", runSummary("T", "failed", 0, [10], [], false, [2]).players[0] === "Player 1  +10 XP");
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All skill point checks passed");
