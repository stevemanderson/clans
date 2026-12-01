// Checks for the party record (Academy and Trials 01, REQ-94): one member per joined device, in join order, holding
// a whelp's progress outside any scene. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { padDevice, whelpColor } from "../src/state/players";
import { KEYBOARD_DEVICE } from "../src/config/players";
import { CLANS } from "../src/config/clans";
import { createParty, findMember } from "../src/state/party";
import { itemDef, START_GOLD } from "../src/config/items";
import { addItem } from "../src/state/inventory";
import { grantXp } from "../src/state/xp";
import { spendPoint } from "../src/state/whelpStats";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// REQ-94: a party has one member per device, in join order, each with its own fresh progress and join colour.
{
  const devices = [KEYBOARD_DEVICE, padDevice(0)];
  const party = createParty(devices);
  check("a party has one member per device", party.length === 2, `${party.length}`);
  check("members keep join order", party[0].device === KEYBOARD_DEVICE && party[1].device === padDevice(0));
  check("colour follows join order", party[0].color === whelpColor(0) && party[1].color === whelpColor(1));
  check("a fresh member starts at level 1 with an empty-ish starting bag", party[0].stats.level === 1 && party[0].stats.xp === 0);
}

// Clans 01, REQ-127: each member holds the clan its slot locked, two members may share a clan, and a member with no
// clan given takes the first.
{
  const party = createParty([KEYBOARD_DEVICE, padDevice(0), padDevice(1)], ["drone", "shadow", "shadow"]);
  check("members hold their clans", party.map((m) => m.clan).join(",") === "drone,shadow,shadow", party.map((m) => m.clan).join(","));
  check("a member with no clan given takes the first", createParty([KEYBOARD_DEVICE])[0].clan === CLANS[0].id);
  let threw = false;
  try {
    createParty([KEYBOARD_DEVICE], ["nope"]);
  } catch {
    threw = true;
  }
  check("an unknown clan id fails when the party is built", threw);
}

// REQ-94: a party lookup returns the same member, so a change to it is kept.
{
  const party = createParty([KEYBOARD_DEVICE, padDevice(0)]);
  const first = findMember(party, KEYBOARD_DEVICE)!;
  grantXp(first.stats, 1000);
  spendPoint(first.stats, "attack");
  addItem(first.inventory, itemDef("sword"), 1);

  const lookedUpAgain = findMember(party, KEYBOARD_DEVICE)!;
  check("the XP change is kept", lookedUpAgain.stats.xp === first.stats.xp, `${lookedUpAgain.stats.xp}`);
  check("the level reached from that XP is kept", lookedUpAgain.stats.level === first.stats.level, `${lookedUpAgain.stats.level}`);
  check("the spent stat point is kept", lookedUpAgain.stats.unspentPoints === first.stats.unspentPoints);
  check(
    "the bag change is kept",
    lookedUpAgain.inventory.bag.some((cell) => cell !== null && cell.item.id === "sword"),
  );

  const other = findMember(party, padDevice(0))!;
  check("a different device's member is untouched", other.stats.xp === 0 && other.stats.level === 1);
  check("an unjoined device has no member", findMember(party, padDevice(1)) === undefined);
}

// Shop 01, REQ-103: each member has their own gold, starting at START_GOLD (0), and a scene restarted with the same
// party finds it kept: the scene reads gold back from the party record by device (openMenu), so the record is what keeps it.
{
  check("the start gold is 0", START_GOLD === 0, `${START_GOLD}`);
  const party = createParty([KEYBOARD_DEVICE, padDevice(0)]);
  check("every member starts with the start gold", party.every((m) => m.gold === START_GOLD));
  findMember(party, KEYBOARD_DEVICE)!.gold = 37;
  const afterRestart = findMember(party, KEYBOARD_DEVICE)!;
  check("a change to a member's gold is kept in the party record", afterRestart.gold === 37, `${afterRestart.gold}`);
  check("each member's gold is their own", findMember(party, padDevice(0))!.gold === START_GOLD);
}

// Edge case: the game started without the lobby gets a one-member party for the keyboard.
{
  const party = createParty([KEYBOARD_DEVICE]);
  check("a keyboard-only start is a party of one", party.length === 1 && party[0].device === KEYBOARD_DEVICE);
}

console.log(failures === 0 ? "All party checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
