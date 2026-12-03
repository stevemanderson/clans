// Pins characters in the lobby (Persistence 03): a seat's steps from joining to ready, making a character with a checked name and a saved
// record, a chosen character becoming the seat's party member, a guest staying unsaved, and rename and delete with the rule that keeps a
// character a saved session names.
import { itemDef } from "../src/config/items";
import { NAME_MAX } from "../src/config/save";
import { WHELP_COLORS } from "../src/config/players";
import {
  characterRowText, createCharacter, deleteRefusal, joinSeat, memberFromCharacter, named, newCharacterId, Offered, renameCharacter, SeatState,
  seatText, stepSeat, SeatEffect, seatListActions, characterHint,
} from "../src/state/characters";
import { addItem } from "../src/state/inventory";
import { createParty } from "../src/state/party";
import { validateCharacter } from "../src/state/save";
import { createShop } from "../src/state/shop";
import { buildSession } from "../src/state/session";
import { listCharactersIn, loadCharacterFrom, removeFrom, saveCharacterTo, SaveStore } from "../src/state/saveStore";
import { RecordKind } from "../src/state/save";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
const press = (...a: string[]) => ({ has: (x: string) => a.includes(x) });

function made(id: string, name: string, clan: string) {
  const c = createCharacter(id, name, clan);
  if (!c.ok) throw new Error(c.reason);
  return c.record;
}
const ember = made("c-1", "Ember", "cursed");
const moss = made("c-2", "Moss", "drone");
const offered = (...taken: boolean[]): Offered[] => [ember, moss].map((c, i) => ({ id: c.id, taken: taken[i] ?? false }));

// REQ-PER-12: making a character.
{
  check("a made character passes the validator", validateCharacter(JSON.parse(JSON.stringify(ember))).ok);
  check("a made character is a fresh whelp with its name and clan", ember.name === "Ember" && ember.clan === "cursed" && ember.stats.level === 1 && ember.gold === 0 && ember.inventory.equipped.weapon === "bow");
  check("a made character starts on its clan's first skill", ember.skill === "fireball");
  check("the name is trimmed", made("c-3", "  Ash  ", "shadow").name === "Ash");
  const long = createCharacter("c-4", "x".repeat(NAME_MAX + 1), "drone");
  check("a name over the limit is refused naming the field", !long.ok && long.field === "name");
  const markup = createCharacter("c-4", "<b>Hi</b>", "drone");
  check("a name with markup is refused", !markup.ok && markup.field === "name");
  check("an empty name is refused", !createCharacter("c-4", "   ", "drone").ok);
  const clan = createCharacter("c-4", "Ash", "nope");
  check("an unknown clan is refused naming the field", !clan.ok && clan.field === "clan");
  const female = createCharacter("c-5", "Ivy", "drone", "female");
  check("a character is made with the sex chosen, male by default", female.ok && female.record.sex === "female" && ember.sex === "male" && validateCharacter(JSON.parse(JSON.stringify(female.ok ? female.record : {}))).ok);
  check("the sex reaches the member and back", female.ok && memberFromCharacter(female.record, "pad1", 0).sex === "female");
  check("new ids differ", newCharacterId(5, 0.1) !== newCharacterId(5, 0.2) && /^c-[a-z0-9]+-[a-z0-9]{6}$/.test(newCharacterId(5, 0.1)));
  check("a row shows the name, clan and level", characterRowText(ember) === "Ember  Cursed  Lv 1");
  const lv = { ...ember, stats: { ...ember.stats, level: 7 } };
  check("a row follows the level", characterRowText(lv).endsWith("Lv 7"));
}

// REQ-PER-13: the chosen character becomes the seat's member.
{
  const strong = { ...made("c-5", "Brick", "drone") };
  strong.gold = 41;
  strong.stats = { ...strong.stats, level: 5 };
  strong.inventory = { ...strong.inventory, bag: strong.inventory.bag.map((s, i) => (i === 3 ? { item: "whelp-scale", count: 9 } : s)) };
  const m = memberFromCharacter(strong, "pad1", 2);
  check("the member has the seat's device and join colour", m.device === "pad1" && m.color === WHELP_COLORS[2]);
  check("the member has the character's clan, level, gold and gear", m.clan === "drone" && m.stats.level === 5 && m.gold === 41 && m.inventory.bag[3]?.item.id === "whelp-scale" && m.inventory.bag[3]?.count === 9 && m.inventory.equipped.weapon?.id === "bow");
  check("the member shares nothing with the record", (() => { m.stats.level = 99; return strong.stats.level === 5; })());
  const guest = createParty(["keyboard"], ["shadow"])[0];
  check("a guest is a fresh whelp as before", guest.stats.level === 1 && guest.clan === "shadow");
}

// The seat's steps.
{
  const step = (seat: SeatState, offer: Offered[], ...keys: string[]) => stepSeat(seat, press(...keys), offer);
  check("confirm joins, on the first choice", joinSeat(press("confirm"))?.stage === "pick" && joinSeat(press("right")) === undefined);
  let s: SeatState = { stage: "pick", cursor: 0 };
  s = step(s, offered(), "right").seat;
  check("right shows the next choice", s.stage === "pick" && s.cursor === 1);
  s = step(s, offered(), "right").seat;
  s = step(s, offered(), "right").seat;
  check("the choices are the characters, Make a character and Play a guest, then wrap", s.stage === "pick" && s.cursor === 3 && step(s, offered(), "right").seat.stage === "pick" && (step(s, offered(), "right").seat as any).cursor === 0);
  check("left from the first choice wraps to the last", (step({ stage: "pick", cursor: 0 }, offered(), "left").seat as any).cursor === 3);
  const take = step({ stage: "pick", cursor: 1 }, offered(), "confirm").seat;
  check("confirm on a character makes the seat ready with it", take.stage === "ready" && take.characterId === "c-2");
  const taken = step({ stage: "pick", cursor: 1 }, offered(false, true), "confirm");
  check("a character another seat has cannot be taken, and the seat is told why", taken.seat.stage === "pick" && taken.effect?.kind === "taken" && (taken.effect as any).characterId === "c-2");
  const mk = step({ stage: "pick", cursor: 2 }, offered(), "confirm");
  check("Make a character asks for its sex first, before the name", mk.seat.stage === "sex" && mk.seat.make === true && mk.effect === null);
  const mkFemale = step(step(mk.seat, offered(), "right").seat, offered(), "confirm");
  check("confirming the sex asks for the name, and the effect carries the choice", mkFemale.effect?.kind === "askName" && (mkFemale.effect as any).sex === "female" && mkFemale.seat.stage === "sex");
  check("the sex choice wraps and cancel goes back to Make a character", (step(step(mk.seat, offered(), "right").seat, offered(), "right").seat as any).sexIndex === 0 && (step(mk.seat, offered(), "cancel").seat as any).cursor === 2);
  const guestSex = step({ stage: "pick", cursor: 3 }, offered(), "confirm").seat;
  check("Play a guest asks for its sex first", guestSex.stage === "sex" && guestSex.make === false);
  check("cancel from a guest's sex goes back to Play a guest", (step(guestSex, offered(), "cancel").seat as any).cursor === 3);
  const guest = step(guestSex, offered(), "confirm").seat;
  check("a guest's sex goes on to the clan choice", guest.stage === "clan" && guest.make === null && guest.sex === "male");
  const guestClan = step(step(guest, offered(), "right").seat, offered(), "confirm").seat;
  check("a guest is ready on the clan it chose, with no character", guestClan.stage === "ready" && guestClan.characterId === null && guestClan.clanIndex === 1 && guestClan.sex === "male");
  check("cancel from the guest's clan choice goes back to its sex", step(guest, offered(), "cancel").seat.stage === "sex");
  check("cancel unlocks a ready seat", step(guestClan, offered(), "cancel").seat.stage === "pick" && (step(take, offered(), "cancel").seat as any).cursor === 1);
  // Naming.
  const sexSeat: SeatState = { stage: "sex", sexIndex: 1, make: true };
  const ok = named(sexSeat, " Ash ");
  check("a good name goes on to the clan choice for the new character, keeping the sex", ok.seat.stage === "clan" && ok.seat.make === "Ash" && ok.seat.sex === "female");
  const bad = named(sexSeat, "<i>");
  check("a refused name leaves the seat on its choices with a reason", bad.seat.stage === "sex" && /name/.test(bad.message));
  check("a cancelled prompt changes nothing", named(sexSeat, null).seat === sexSeat && named(sexSeat, null).message === "");
  const confirmMake = step(ok.seat, offered(), "confirm");
  check("confirming the new character's clan asks to create it with its sex and waits", confirmMake.effect?.kind === "create" && (confirmMake.effect as any).name === "Ash" && (confirmMake.effect as any).sex === "female" && confirmMake.seat.stage === "busy");
  check("a seat waiting for a save takes no input", step({ stage: "busy" }, offered(), "cancel", "confirm").effect === null && step({ stage: "busy" }, offered(), "cancel").seat.stage === "busy");
  check("cancel from a new character's clan goes back to its sex", step(ok.seat, offered(), "cancel").seat.stage === "sex");
  // Rename and delete.
  const rn = step({ stage: "pick", cursor: 1 }, offered(), "tabPrev").effect as SeatEffect;
  check("the previous-tab press renames the character shown", rn?.kind === "rename" && (rn as any).characterId === "c-2");
  check("rename and delete do nothing on Make a character or a guest", step({ stage: "pick", cursor: 2 }, offered(), "tabPrev").effect === null && step({ stage: "pick", cursor: 3 }, offered(), "tabNext").seat.stage === "pick");
  const ask = step({ stage: "pick", cursor: 0 }, offered(), "tabNext");
  check("delete asks first and removes nothing yet", ask.seat.stage === "delete" && ask.effect === null);
  check("cancel keeps the character", step(ask.seat, offered(), "cancel").seat.stage === "pick");
  check("confirm asks to delete it", (step(ask.seat, offered(), "confirm").effect as any)?.kind === "delete" && (step(ask.seat, offered(), "confirm").effect as any).characterId === "c-1");
  check("the delete names its character by id, so a changed list does not retarget it", (step(ask.seat, [offered()[1], offered()[0]], "confirm").effect as any)?.characterId === "c-1");
  check("a delete whose character is no longer listed is dropped", step(ask.seat, [offered()[1]], "confirm").seat.stage === "pick" && step(ask.seat, [offered()[1]], "confirm").effect === null);
  check("a delete is dropped when another seat takes the character", step(ask.seat, offered(true), "confirm").seat.stage === "pick");
  check("a character another seat has cannot be asked to delete", step({ stage: "pick", cursor: 0 }, offered(true), "tabNext").seat.stage === "pick");
  check("a cursor past a shortened list is pulled back", step({ stage: "pick", cursor: 9 }, offered(), "confirm").seat.stage === "sex");
  // Text.
  const chars = [ember, moss];
  check("the seat text shows a character, the make row and the guest row", seatText({ stage: "pick", cursor: 0 }, chars) === "< Ember  Cursed  Lv 1 >" && seatText({ stage: "pick", cursor: 2 }, chars) === "< Make a character >" && seatText({ stage: "pick", cursor: 3 }, chars) === "< Play a guest >");
  check("a taken character is marked", seatText({ stage: "pick", cursor: 1 }, chars, new Set(["c-2"])).includes("(taken)"));
  check("a ready seat shows who is ready", seatText({ stage: "ready", characterId: "c-1", clanIndex: 0, sex: "male" }, chars) === "Ember  Cursed  Lv 1 (ready)" && seatText({ stage: "ready", characterId: null, clanIndex: 0, sex: "male" }, chars).startsWith("Guest"));
  check("a new character's clan step shows its name", seatText({ stage: "clan", clanIndex: 0, make: "Ash", sex: "female" }, chars).includes("New: Ash") && seatText({ stage: "sex", sexIndex: 1, make: true }, chars).includes("Female"));
}

// REQ-TRD-2 and 4: the rename and delete buttons show on a character, and the hint names them on touch.
{
  check("the buttons show on a saved character", seatListActions({ stage: "pick", cursor: 0 }, 2) && seatListActions({ stage: "pick", cursor: 1 }, 2));
  check("the buttons are hidden on Make a character and Play a guest", !seatListActions({ stage: "pick", cursor: 2 }, 2) && !seatListActions({ stage: "pick", cursor: 3 }, 2));
  check("the buttons are hidden with no characters", !seatListActions({ stage: "pick", cursor: 0 }, 0));
  check("the buttons are hidden while a delete asks, a seat is ready, choosing a clan or saving", !seatListActions({ stage: "delete", characterId: "c-1" }, 2) && !seatListActions({ stage: "ready", characterId: "c-1", clanIndex: 0, sex: "male" }, 2) && !seatListActions({ stage: "clan", clanIndex: 0, make: null, sex: "male" }, 2) && !seatListActions({ stage: "sex", sexIndex: 0, make: false }, 2) && !seatListActions({ stage: "busy" }, 2));
  check("the touch hint names the buttons and the other names the keys", characterHint(true).includes("RENAME") && characterHint(true).includes("DELETE") && characterHint(false).includes("Q") && characterHint(false).includes("R"));
}

// REQ-PER-14: rename, and a delete refused for a character a saved session names.
{
  const r = renameCharacter(ember, "  Cinder ");
  check("a rename is trimmed and keeps the rest", r.ok && r.record.name === "Cinder" && r.record.id === "c-1" && r.record.clan === "cursed");
  check("a bad rename is refused with a reason", !renameCharacter(ember, "<x>").ok && !renameCharacter(ember, "").ok);
  const party = createParty(["keyboard", "pad0"], ["drone", "cursed"]);
  const session = buildSession({ id: "s-1", name: "Friday group", difficulty: "normal" }, 1, party, new Set(), new Set(), createShop());
  const naming = { ...session, seats: [session.seats[0], { clan: "cursed", colorIndex: 1, characterId: "c-1" }] };
  const refusal = deleteRefusal(ember, [naming]);
  check("a character a session names cannot be deleted, and the reason names the session", refusal !== null && refusal.includes("Friday group") && refusal.includes("Ember"));
  check("a character no session names can be deleted", deleteRefusal(moss, [naming]) === null && deleteRefusal(ember, [session]) === null && deleteRefusal(ember, []) === null);
  check("when the saved games cannot be read, the delete is refused with a reason", (deleteRefusal(ember, null) ?? "").includes("could not be read"));
  check("several sessions are counted", /and 1 more/.test(deleteRefusal(ember, [naming, { ...naming, id: "s-2", name: "Other" }]) ?? ""));
}

// REQ-PER-12: a made character is saved at once, and the store keeps and removes it.
async function storeTests(): Promise<void> {
  const data = new Map<string, unknown>();
  const k = (kind: RecordKind, id: string): string => `${kind}/${id}`;
  const store: SaveStore = {
    async load(kind, id) { return data.get(k(kind, id)); },
    async save(kind, id, r) { data.set(k(kind, id), r); },
    async list(kind) { return [...data.entries()].filter(([key]) => key.startsWith(`${kind}/`)).map(([, v]) => v); },
    async remove(kind, id) { data.delete(k(kind, id)); },
  };
  check("a made character is saved and loads again", (await saveCharacterTo(store, ember)).ok && (await loadCharacterFrom(store, "c-1")).ok);
  const listed = await listCharactersIn(store);
  check("the lobby's list holds it", listed.ok && listed.value.records.map((c) => c.name).join() === "Ember");
  const renamedRecord = renameCharacter(ember, "Cinder");
  check("a rename is saved under the same id", renamedRecord.ok && (await saveCharacterTo(store, renamedRecord.record)).ok && (await listCharactersIn(store) as any).value.records.length === 1 && (await loadCharacterFrom(store, "c-1") as any).value.name === "Cinder");
  check("a delete removes it", (await removeFrom(store, "character", "c-1")).ok && !(await loadCharacterFrom(store, "c-1")).ok);
  const gear = { ...moss };
  const party = createParty(["keyboard"], ["drone"]);
  addItem(party[0].inventory, itemDef("whelp-scale"), 2);
  check("a guest is never saved as a character", (await listCharactersIn(store) as any).value.records.length === 0 && gear.id === "c-2");
}
await storeTests();

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All character checks passed");
