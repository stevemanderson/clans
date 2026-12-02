// Pins characters in sessions (Persistence 04): a seat's whelp saved back to its character, the same character in two sessions, a session
// naming a character instead of holding it, and a character deleted or renamed since.
import { itemDef } from "../src/config/items";
import { createCharacter, memberFromCharacter, memberToCharacter } from "../src/state/characters";
import { addItem } from "../src/state/inventory";
import { createParty } from "../src/state/party";
import { RecordKind, validateCharacter, validateSession } from "../src/state/save";
import { saveMembersBack } from "../src/state/saveBack";
import { loadCharacterFrom, saveCharacterTo, SaveStore } from "../src/state/saveStore";
import { buildSession, resumeSession } from "../src/state/session";
import { createShop } from "../src/state/shop";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function memoryStore(): SaveStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  const k = (kind: RecordKind, id: string): string => `${kind}/${id}`;
  return {
    data,
    async load(kind, id) { return data.get(k(kind, id)); },
    async save(kind, id, r) { data.set(k(kind, id), JSON.parse(JSON.stringify(r))); },
    async list(kind) { return [...data.entries()].filter(([key]) => key.startsWith(`${kind}/`)).map(([, v]) => v); },
    async remove(kind, id) { data.delete(k(kind, id)); },
  };
}
const made = (id: string, name: string, clan: string) => { const c = createCharacter(id, name, clan); if (!c.ok) throw new Error(c.reason); return c.record; };

// REQ-PER-15: a member saved back to its character keeps its level, gear, chest and gold, and a round trip changes nothing else.
{
  const ember = made("c-1", "Ember", "cursed");
  const m = memberFromCharacter(ember, "keyboard", 0);
  check("a member made from a character knows its character", m.characterId === "c-1");
  m.stats.level = 6;
  m.stats.xp = 120;
  m.gold = 75;
  addItem(m.inventory, itemDef("whelp-scale"), 4);
  m.chest[2] = { item: itemDef("sword"), count: 1 };
  const back = memberToCharacter(ember, m);
  check("the character gets the member's level, gold, bag and chest", back.stats.level === 6 && back.stats.xp === 120 && back.gold === 75 && back.inventory.bag.some((s) => s?.item === "whelp-scale" && s.count === 4) && back.chest[2]?.item === "sword");
  check("the character keeps its id, name and clan", back.id === "c-1" && back.name === "Ember" && back.clan === "cursed");
  check("the saved character passes the validator", validateCharacter(JSON.parse(JSON.stringify(back))).ok);
  const again = memberFromCharacter(back, "pad1", 2);
  check("a character comes back as it left", again.stats.level === 6 && again.gold === 75 && again.inventory.bag.some((s) => s?.item.id === "whelp-scale" && s.count === 4) && again.chest[2]?.item.id === "sword");
}

async function storeTests(): Promise<void> {
  const store = memoryStore();
  const ember = made("c-1", "Ember", "cursed");
  const moss = made("c-2", "Moss", "drone");
  await saveCharacterTo(store, ember);
  await saveCharacterTo(store, moss);

  // Two seats, one a character and one a guest.
  const party = [memberFromCharacter(ember, "keyboard", 0), createParty(["keyboard", "pad0"], ["drone", "drone"])[1]];
  party[0].stats.level = 4;
  party[0].gold = 20;
  party[1].gold = 99;
  const session = buildSession({ id: "s-1", name: "A", difficulty: "normal" }, 1, party, new Set(), new Set(), createShop());
  check("a session names a character seat by id and holds a guest's whelp", session.seats[0].characterId === "c-1" && session.seats[0].member === undefined && session.seats[1].member?.gold === 99 && session.seats[1].characterId === undefined);
  check("that session passes the validator", validateSession(JSON.parse(JSON.stringify(session))).ok);

  const message = await saveMembersBack(store, party);
  const stored = await loadCharacterFrom(store, "c-1") as any;
  check("saving back writes the character and reports no problem", message === null && stored.ok && stored.value.stats.level === 4 && stored.value.gold === 20);
  check("a guest is not saved as a character", store.data.size === 2 && !(await loadCharacterFrom(store, "c-3")).ok);

  // REQ-PER-16: the same character in a different session: the latest save wins.
  const second = memberFromCharacter(stored.value, "keyboard", 0);
  second.stats.level = 7;
  await saveMembersBack(store, [second]);
  const first = party[0];
  check("the later save is the one kept", (await loadCharacterFrom(store, "c-1") as any).value.stats.level === 7 && first.stats.level === 4);
  const sessionB = buildSession({ id: "s-2", name: "B", difficulty: "normal" }, 2, [second], new Set(), new Set(), createShop());
  check("two sessions can name one character", sessionB.seats[0].characterId === "c-1" && session.seats[0].characterId === "c-1");

  // REQ-PER-18: a rename since the game began is kept, a change since is taken, and a deletion is reported and does not stop the game.
  await saveCharacterTo(store, { ...(await loadCharacterFrom(store, "c-1") as any).value, name: "Cinder" });
  await saveMembersBack(store, [second]);
  check("a rename made since the game began is kept when the whelp is saved back", (await loadCharacterFrom(store, "c-1") as any).value.name === "Cinder");
  const chars = [(await loadCharacterFrom(store, "c-1") as any).value];
  const resumed = resumeSession(session, ["keyboard", "pad0"], chars);
  check("a resumed seat takes the character as it is now", resumed.ok && resumed.seats[0]?.stats.level === 7 && resumed.seats[0]?.characterId === "c-1" && resumed.seats[1]?.gold === 99);
  await store.remove("character", "c-1");
  const gone = await saveMembersBack(store, [second]);
  check("a deleted character is reported and nothing is written", typeof gone === "string" && gone.length > 0 && !store.data.has("character/c-1"));
  check("a resume whose character is gone leaves that seat to ask", (() => { const r = resumeSession(session, ["keyboard", "pad0"], []); return r.ok && r.seats[0] === null && r.seats[1] !== null; })());

  // A store that throws leaves the game running.
  const throwing: SaveStore = { async load() { throw new Error("x"); }, async save() { throw new Error("x"); }, async list() { throw new Error("x"); }, async remove() { throw new Error("x"); } };
  const t = await saveMembersBack(throwing, [second]);
  check("a store that throws gives a message and does not throw", typeof t === "string");
  check("a party of guests writes nothing", (await saveMembersBack(store, createParty(["keyboard"]))) === null);
}
await storeTests();

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All save-back checks passed");
