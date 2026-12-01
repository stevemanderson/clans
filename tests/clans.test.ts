// Checks for the clan table and the lobby clan choice (Clans 01): the table check, cycling with wrap, locking, unlocking,
// and the join frame. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { Clan, CLANS } from "../src/config/clans";
import { ClanChoice, clanChoiceText, findClan, stepClanChoice, validateClans } from "../src/state/clans";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function throwsWith(fn: () => void, text: string): boolean {
  try {
    fn();
    return false;
  } catch (e) {
    return (e as Error).message.includes(text);
  }
}

const press = (...actions: string[]): ReadonlySet<string> => new Set(actions);
const NONE = press();

// REQ-124: the table starts with Shadow and Drone, passes its check, and a bad table fails naming the problem.
{
  check("the table starts with Shadow then Drone", CLANS.map((c) => c.name).join(",") === "Shadow,Drone", CLANS.map((c) => c.name).join(","));
  check("the shipped table passes its check", !throwsWith(() => validateClans(), ""));
  const dup: Clan[] = [...CLANS, { ...CLANS[0] }];
  check("a duplicate clan id fails and names it", throwsWith(() => validateClans(dup), `"${CLANS[0].id}" is listed twice`));
  check("an empty table fails", throwsWith(() => validateClans([]), "empty"));
  check("findClan finds a clan by id", findClan("drone").name === "Drone");
  check("findClan throws on an unknown id", throwsWith(() => findClan("nope"), `"nope"`));
}

// REQ-125, join frame: an open slot joins on confirm, choosing the first clan, and the same press does not lock it.
{
  const joined = stepClanChoice(undefined, press("confirm"));
  check("confirm on an open slot joins it", joined !== undefined);
  check("a new slot starts on the first clan", joined?.clanIndex === 0);
  check("the join press does not lock", joined?.locked === false);
  check("no confirm leaves the slot open", stepClanChoice(undefined, press("right", "cancel")) === undefined);
  check("a later confirm locks", stepClanChoice(joined!, press("confirm")).locked === true);
}

// REQ-125, cycling: right and left wrap at either end.
{
  const start: ClanChoice = { clanIndex: 0, locked: false };
  const right = stepClanChoice(start, press("right"), 2);
  check("right moves to the next clan", right.clanIndex === 1);
  check("right past the last wraps to the first", stepClanChoice(right, press("right"), 2).clanIndex === 0);
  check("left past the first wraps to the last", stepClanChoice(start, press("left"), 3).clanIndex === 2);
  check("left and right in one frame cancel out", stepClanChoice(start, press("left", "right"), 3).clanIndex === 0);
  check("no press keeps the choice", stepClanChoice(right, NONE, 2) === right);
}

// REQ-125, locking and unlocking: a locked slot ignores left, right and confirm, and cancel unlocks it on the same clan.
{
  const locked = stepClanChoice({ clanIndex: 1, locked: false }, press("confirm"), 2);
  check("confirm locks the current clan", locked.locked && locked.clanIndex === 1);
  check("a locked slot ignores right", stepClanChoice(locked, press("right"), 2).clanIndex === 1);
  check("a locked slot stays locked on confirm", stepClanChoice(locked, press("confirm"), 2).locked);
  const unlocked = stepClanChoice(locked, press("cancel"), 2);
  check("cancel unlocks, keeping the clan", !unlocked.locked && unlocked.clanIndex === 1);
  check("cancel while choosing does nothing", !stepClanChoice(unlocked, press("cancel"), 2).locked);
}

// REQ-125: the slot text.
{
  check("choosing reads < Shadow >", clanChoiceText({ clanIndex: 0, locked: false }) === "< Shadow >");
  check("locked reads Shadow (ready)", clanChoiceText({ clanIndex: 0, locked: true }) === "Shadow (ready)");
}

console.log(failures === 0 ? "All clan checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
