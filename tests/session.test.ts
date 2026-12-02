// Pins saving and resuming a session (Persistence 02): when saving is allowed, the record built from a party and the shared state, the saved
// list's order, rows and cursor, a rename and a delete that asks first, the lobby's seat claims, and the party a record resumes as.
import { itemDef } from "../src/config/items";
import { WHELP_COLORS } from "../src/config/players";
import { addItem } from "../src/state/inventory";
import { createParty } from "../src/state/party";
import { GroupPhase } from "../src/state/phase";
import { validateSession } from "../src/state/save";
import { createCharacter } from "../src/state/characters";
import { createShop } from "../src/state/shop";
import { takeSaveNotice, setSaveNotice } from "../src/state/saveNotice";
import {
  allClaimed, buildSession, canSaveIn, ClaimState, dropDevice, newClaims, newestFirst, newSessionInfo, renamed, resumeSession,
  sessionRowText, startListActions, startListHint, START_STATE, stepClaim, stepStart, timeText, visibleWindow,
} from "../src/state/session";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const press = (...a: string[]) => ({ has: (x: string) => a.includes(x) });

// REQ-PER-6: saving is allowed in the Academy and refused in a Trial.
{
  const phases: GroupPhase[] = ["academy", "trialSelect", "countdown", "trial", "results", "failed"];
  check("saving is allowed in the Academy and its Trial select", canSaveIn("academy") && canSaveIn("trialSelect"));
  check("saving is refused in the countdown, a Trial and the results screens", phases.filter((p) => !canSaveIn(p)).join() === "countdown,trial,results,failed");
}

const ember = (() => { const c = createCharacter("c-1", "Ember", "cursed"); if (!c.ok) throw new Error(c.reason); return c.record; })();

// REQ-PER-6: the record built from a party and the shared state.
const party = createParty(["keyboard", "pad0"], ["drone", "mystic"]);
addItem(party[0].inventory, itemDef("whelp-scale"), 5);
party[0].gold = 33;
party[1].stats.level = 3;
const shop = createShop();
shop.gold = 77;
const info = newSessionInfo(1_700_000_000_000, 0.5);
const record = buildSession(info, 1_700_000_100_000, party, new Set(["training-ground"]), new Set(["blob"]), shop);
{
  check("a new session has an id the format accepts and a default name", /^s-[a-z0-9]+-[a-z0-9]{6}$/.test(info.id) && info.name.startsWith("Game "));
  check("two sessions made at once have different ids", newSessionInfo(5, 0.1).id !== newSessionInfo(5, 0.2).id);
  check("the built record passes the validator", validateSession(JSON.parse(JSON.stringify(record))).ok);
  check("the record holds each seat as its member is", record.seats.length === 2 && record.seats[0].clan === "drone" && record.seats[0].member?.gold === 33 && record.seats[1].member?.stats.level === 3);
  check("the record holds each shared set and the shop", record.completed.join() === "training-ground" && record.seen.join() === "blob" && record.shop.gold === 77 && record.savedAt === 1_700_000_100_000);
  check("each seat keeps its join colour index", record.seats[0].colorIndex === 0 && record.seats[1].colorIndex === 1);
}

// REQ-PER-9: resuming gives back the party and the shared state as saved.
{
  const r = resumeSession(JSON.parse(JSON.stringify(record)), ["keyboard", "pad0"]);
  check("a record resumes", r.ok);
  if (r.ok) {
    check("each seat's member is as saved, on its device and colour", r.seats[0].device === "keyboard" && r.seats[0].gold === 33 && r.seats[0].color === WHELP_COLORS[0] && r.seats[1].stats.level === 3 && r.seats[1].clan === "mystic");
    check("the bag's items come back from the tables", r.seats[0]!.inventory.bag.some((s) => s?.item.id === "whelp-scale" && s.count === 5) && r.seats[0]!.inventory.equipped.weapon?.id === "bow");
    check("completed, seen and the shop come back", r.completed.has("training-ground") && r.seen.has("blob") && r.shop.gold === 77 && r.info.id === info.id);
  }
  const swapped = resumeSession(record, ["pad1", "keyboard"]);
  check("the device that claimed a seat plays that seat", swapped.ok && swapped.seats[0].device === "pad1" && swapped.seats[0].clan === "drone");
  check("a seat without a device does not resume", !resumeSession(record, ["keyboard", null]).ok);
  // REQ-PER-18: a seat that plays a character takes it as it is stored now, and a seat whose character is gone is left for the lobby to ask.
  const levelled = { ...ember, stats: { ...ember.stats, level: 9 }, gold: 500 };
  const withCharacter = { ...record, seats: [record.seats[0], { clan: "cursed", colorIndex: 1, characterId: "c-1" }] };
  const taken = resumeSession(withCharacter, ["keyboard", "pad0"], [levelled]);
  check("a character seat takes the character as it is now", taken.ok && taken.seats[1]?.stats.level === 9 && taken.seats[1]?.gold === 500 && taken.seats[1]?.characterId === "c-1");
  check("a character seat has the seat's device and join colour", taken.ok && taken.seats[1]?.device === "pad0" && taken.seats[1]?.color === WHELP_COLORS[1]);
  const gone = resumeSession(withCharacter, ["keyboard", "pad0"], []);
  check("a seat whose character is gone is left for the lobby, and the game still resumes", gone.ok && gone.seats[1] === null && gone.seats[0] !== null);
  check("with no characters given, a character seat is left for the lobby", (() => { const g = resumeSession(withCharacter, ["keyboard", "pad0"]); return g.ok && g.seats[1] === null; })());
}

// REQ-PER-7: newest first, with the details.
{
  const a = { ...record, id: "a", name: "Old", savedAt: 1000 };
  const b = { ...record, id: "b", name: "New", savedAt: 9000 };
  check("saved sessions list newest first", newestFirst([a, b]).map((r) => r.id).join() === "b,a");
  check("sorting does not change the list it was given", [a, b][0].id === "a");
  const row = sessionRowText(record);
  check("a row shows the name, the seats, the clans and the time", row.includes(info.name) && row.includes("2 seats") && row.includes("Drone, Mystic") && row.includes(timeText(record.savedAt)));
  check("one seat reads as a seat", sessionRowText({ ...record, seats: [record.seats[0]] }).includes("1 seat:"));
}

// REQ-PER-7 and 10: the saved list's cursor, rename and a delete that asks first.
{
  const move = (s: typeof START_STATE, n: number, ...a: string[]) => stepStart(s, press(...a), n);
  check("the list opens on New game, and confirm starts one", move(START_STATE, 2, "confirm").action?.kind === "new");
  const down = move(START_STATE, 2, "down");
  check("down moves to the first saved session", down.state.cursor === 1 && down.action === null);
  check("confirm on a saved session resumes it", move(down.state, 2, "confirm").action?.kind === "resume" && (move(down.state, 2, "confirm").action as any).index === 0);
  check("up from New game wraps to the last", move(START_STATE, 2, "up").state.cursor === 2);
  check("down from the last wraps to New game", move({ cursor: 2, mode: "list" }, 2, "down").state.cursor === 0);
  check("rename acts on the saved session under the cursor", (move(down.state, 2, "tabPrev").action as any)?.kind === "rename" && (move({ cursor: 2, mode: "list" }, 2, "tabPrev").action as any).index === 1);
  check("rename and delete do nothing on New game", move(START_STATE, 2, "tabPrev").action === null && move(START_STATE, 2, "tabNext").state.mode === "list");
  const asking = move(down.state, 2, "tabNext");
  check("delete asks first and removes nothing yet", asking.state.mode === "delete" && asking.action === null);
  check("cancel keeps it", move(asking.state, 2, "cancel").state.mode === "list" && move(asking.state, 2, "cancel").action === null);
  check("while asking, the cursor does not move and confirm deletes", move(asking.state, 2, "down").state.cursor === 1 && (move(asking.state, 2, "confirm").action as any)?.kind === "delete");
  check("after a delete the cursor stays on a row", move({ cursor: 2, mode: "delete" }, 2, "confirm").state.cursor === 1 && move({ cursor: 1, mode: "delete" }, 1, "confirm").state.cursor === 0);
  check("a cursor past the end after a refresh is pulled back", move({ cursor: 5, mode: "list" }, 1).state.cursor === 1);
  const ok = renamed(record, "  Friday group ");
  check("a rename is trimmed and keeps the saved time", ok.ok && ok.record.name === "Friday group" && ok.record.savedAt === record.savedAt);
  const bad = renamed(record, "<b>");
  check("a bad name is refused with a reason", !bad.ok && bad.field === "name");
  check("an empty name is refused", !renamed(record, "   ").ok);
}

// A long list is cut to the screen and keeps the cursor in view.
{
  check("a list that fits is all shown", JSON.stringify(visibleWindow(0, 3, 10)) === JSON.stringify({ start: 0, end: 3 }));
  check("the window holds the cursor near its middle", JSON.stringify(visibleWindow(10, 30, 7)) === JSON.stringify({ start: 7, end: 14 }));
  check("the window stops at the ends", visibleWindow(0, 30, 7).start === 0 && visibleWindow(29, 30, 7).end === 30 && visibleWindow(29, 30, 7).start === 23);
  check("the window is never empty", visibleWindow(0, 5, 0).end - visibleWindow(0, 5, 0).start === 1 && visibleWindow(0, 0, 5).end >= 0);
  let ok = true;
  for (let c = 0; c < 30; c++) for (const size of [1, 2, 5, 9]) { const w = visibleWindow(c, 30, size); ok = ok && c >= w.start && c < w.end && w.end - w.start === size; }
  check("the cursor is always inside the window", ok);
}

// REQ-TRD-2 and 4: the rename and delete buttons show on a saved game, and the hint names them on touch.
{
  check("the buttons are hidden on New game", !startListActions({ cursor: 0, mode: "list" }, 3));
  check("the buttons show on a saved game", startListActions({ cursor: 1, mode: "list" }, 3) && startListActions({ cursor: 3, mode: "list" }, 3));
  check("the buttons are hidden while a delete asks", !startListActions({ cursor: 1, mode: "delete" }, 3));
  check("the buttons are hidden when nothing is saved", !startListActions({ cursor: 0, mode: "list" }, 0) && !startListActions({ cursor: 1, mode: "list" }, 0));
  check("the touch hint names the buttons and the other names the keys", startListHint(true).includes("RENAME") && startListHint(true).includes("DELETE") && startListHint(false).includes("Q") && startListHint(false).includes("R"));
}

// REQ-PER-8: seats waiting, each device choosing its own, the game starting when all are taken.
{
  let s: ClaimState = newClaims(2);
  check("no seat is taken at first", !allClaimed(s) && s.claims.every((d) => d === null));
  s = stepClaim(s, "keyboard", press("confirm"));
  check("the join press looks at the first seat and does not claim it", s.claims[0] === null && s.cursors.keyboard === 0);
  s = stepClaim(s, "pad0", press("confirm"));
  s = stepClaim(s, "pad0", press("right"));
  check("a device can move to the other seat", s.cursors.pad0 === 1);
  s = stepClaim(s, "pad0", press("confirm"));
  check("confirm claims the seat it looks at", s.claims[1] === "pad0" && !allClaimed(s));
  const before = s;
  s = stepClaim(s, "keyboard", press("confirm"));
  check("the keyboard claims the first seat and the game can start", s.claims[0] === "keyboard" && allClaimed(s));
  check("stepping does not change the state it was given", before.claims[0] === null);
  const freed = stepClaim(s, "pad0", press("cancel"));
  check("cancel gives a seat up", freed.claims[1] === null && !allClaimed(freed));
  check("a device that holds a seat does not claim another", stepClaim(s, "keyboard", press("right", "confirm")).claims.join() === s.claims.join());
  let t = newClaims(2);
  t = stepClaim(stepClaim(t, "a", press("confirm")), "b", press("confirm"));
  t = stepClaim(t, "a", press("confirm"));
  t = stepClaim(t, "b", press("confirm"));
  check("two devices looking at one seat: the later one takes the next free seat", t.claims[0] === "a" && t.claims[1] === "b");
  check("a device that cannot join with no free seat is ignored", Object.keys(stepClaim(t, "c", press("confirm")).cursors).length === 2);
  const gone = dropDevice(t, "a");
  check("an unplugged device gives up its seat and its place", gone.claims[0] === null && !("a" in gone.cursors) && gone.claims[1] === "b");
  check("a record with no seats never starts", !allClaimed(newClaims(0)));
}

// The message a failed save leaves for the next screen is shown once.
{
  setSaveNotice("Could not save.");
  check("a save notice is taken once", takeSaveNotice() === "Could not save." && takeSaveNotice() === null);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All session checks passed");
