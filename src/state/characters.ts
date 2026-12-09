// Characters in the lobby (Persistence 03): the seat's steps from joining to ready, a character's row, making one, renaming and deleting
// one, and turning one into a party member. Plain functions with no Phaser or browser import, so every rule runs under the Node tests.
import { CLANS } from "../config/clans";
import { DEFAULT_SEX, SEX_LABELS, SEXES, Sex } from "../config/sex";
import { findClan } from "./clans";
import { createPartyMember, PartyMember } from "./party";
import { DeviceId, whelpColor } from "./players";
import { SAVE_VERSION } from "../config/save";
import { CharacterRecord, characterRecord, Checked, checkName, fromWhelpState, SessionRecord, toWhelpState } from "./save";

// ---- Records ----

// REQ-PER-11: "Ember  Cursed  Lv 4".
export function characterRowText(c: CharacterRecord): string {
  return `${c.name}  ${findClan(c.clan).name}  Lv ${c.stats.level}`;
}

// An id that cannot clash with another: the time and a random part, both injected.
export function newCharacterId(now: number, random: number): string {
  return `c-${now.toString(36)}-${Math.floor(random * 36 ** 6).toString(36).padStart(6, "0")}`;
}

// REQ-PER-12: a new character, a whelp as the game makes one today, with the name and clan. The name is checked as every name is, and the clan
// must be in the table. Nothing is saved here.
export function createCharacter(id: string, name: string, clanId: string, sex: Sex = DEFAULT_SEX): Checked<CharacterRecord> {
  const n = checkName(name.trim());
  if (!n.ok) {
    return n;
  }
  if (!CLANS.some((c) => c.id === clanId)) {
    return { ok: false, field: "clan", reason: `clan: ${JSON.stringify(clanId)} is not a clan the game has` };
  }
  return { ok: true, record: characterRecord(id, n.record, createPartyMember("new", 0, clanId, sex)) };
}

// REQ-PER-14: a character under a new name, or the reason the name is refused.
export function renameCharacter(record: CharacterRecord, name: string): Checked<CharacterRecord> {
  const n = checkName(name.trim());
  return n.ok ? { ok: true, record: { ...record, name: n.record } } : n;
}

// REQ-PER-13: a chosen character as the seat's party member, with the seat's device and join colour, as it was saved.
export function memberFromCharacter(record: CharacterRecord, device: DeviceId, joinIndex: number): PartyMember {
  return { device, color: whelpColor(joinIndex), clan: record.clan, ...fromWhelpState(record, record.clan), characterId: record.id };
}

// REQ-PER-15: the character as it is stored now, with a member's own state written over it. The stored record gives the id, name and clan, so
// a rename made since the game began is kept, and the member gives the level, gear, chest, gold, skill and stats. The last save wins.
export function memberToCharacter(current: CharacterRecord, member: PartyMember): CharacterRecord {
  return { ...current, version: SAVE_VERSION, ...toWhelpState(member) };
}

// REQ-PER-14: why a character cannot be deleted, or null when it can. A saved session that names it keeps it. `sessions` is every saved
// session, or null when they could not be read, which is a reason too, since it cannot be known that none names it.
export function deleteRefusal(character: CharacterRecord, sessions: readonly SessionRecord[] | null): string | null {
  if (sessions === null) {
    return `${character.name} was not deleted: the saved games could not be read to check that none uses it.`;
  }
  const using = sessions.filter((s) => s.seats.some((seat) => seat.characterId === character.id));
  if (using.length === 0) {
    return null;
  }
  return `${character.name} is in the saved game "${using[0].name}"${using.length > 1 ? ` and ${using.length - 1} more` : ""}, so it cannot be deleted.`;
}

// ---- A seat in the lobby ----

// One joined device's seat. "pick" chooses among the saved characters, Make a character and Play a guest. "sex" chooses male or female for the
// character about to be made (`make` true) or for a guest, before the name (Growth stages, REQ-8). "clan" chooses a clan for a guest,
// or for the character being made (`make` is its name), carrying the sex chosen. "ready" holds the chosen character's id, or null for a guest,
// with the clan and sex a guest chose.
// "delete" asks before a character goes. "busy" waits for a save and takes no input.
export type SeatState =
  | { stage: "pick"; cursor: number }
  | { stage: "sex"; sexIndex: number; make: boolean }
  | { stage: "clan"; clanIndex: number; make: string | null; sex: Sex }
  | { stage: "ready"; characterId: string | null; clanIndex: number; sex: Sex }
  | { stage: "delete"; characterId: string }
  | { stage: "busy" };

// What the scene does for a step: it asks for a name, then calls `named`; it saves a new character; it renames or deletes one.
export type SeatEffect =
  | { kind: "askName"; sex: Sex }
  | { kind: "create"; name: string; clanIndex: number; sex: Sex }
  | { kind: "rename"; characterId: string }
  | { kind: "delete"; characterId: string }
  | { kind: "taken"; characterId: string };

export interface SeatPresses {
  has(action: string): boolean;
}

// A character offered to the seat: its id, and whether another seat already has it (two seats cannot play one character).
export interface Offered {
  id: string;
  taken: boolean;
}

// The seat's choices are the characters, then Make a character, then Play a guest.
export function pickRows(characters: number): number {
  return characters + 2;
}

// An open slot's confirm joins it on the first choice, and that press is not also a pick (the clan step's pattern).
export function joinSeat(pressed: SeatPresses): SeatState | undefined {
  return pressed.has("confirm") ? { stage: "pick", cursor: 0 } : undefined;
}

function cycle(index: number, step: number, count: number): number {
  return (index + step + count) % count;
}

// REQ-PER-11, 12, 13, 14: one frame of one seat. Left and right cycle the choices, and confirm takes one. A character that is free becomes
// ready. Make a character asks for a name (the scene answers with `named`). Play a guest goes on to the clan choice. The previous-tab press
// renames the character shown and the next-tab press starts a delete, which asks first. Cancel steps back one stage, and a ready seat
// unlocks. The effect, if any, is for the scene to do.
export function stepSeat(seat: SeatState, pressed: SeatPresses, characters: readonly Offered[]): { seat: SeatState; effect: SeatEffect | null } {
  const rows = pickRows(characters.length);
  const step = (pressed.has("right") ? 1 : 0) - (pressed.has("left") ? 1 : 0);
  const stay = { seat, effect: null };
  switch (seat.stage) {
    case "busy":
      return stay;
    case "pick": {
      const cursor = Math.min(seat.cursor, rows - 1);
      const shown = characters[cursor];
      if (pressed.has("confirm")) {
        if (shown) {
          return shown.taken ? { seat: { stage: "pick", cursor }, effect: { kind: "taken", characterId: shown.id } } : { seat: { stage: "ready", characterId: shown.id, clanIndex: 0, sex: DEFAULT_SEX }, effect: null };
        }
        // Make a character and Play a guest both choose a sex first (REQ-8).
        return { seat: { stage: "sex", sexIndex: 0, make: cursor === characters.length }, effect: null };
      }
      if (shown && pressed.has("tabPrev")) {
        return { seat: { stage: "pick", cursor }, effect: { kind: "rename", characterId: shown.id } };
      }
      if (shown && pressed.has("tabNext") && !shown.taken) {
        return { seat: { stage: "delete", characterId: shown.id }, effect: null };
      }
      return { seat: { stage: "pick", cursor: cycle(cursor, step, rows) }, effect: null };
    }
    case "delete": {
      // The delete asks about one character by id, so a list that changes under it never makes it name another.
      const at = characters.findIndex((c) => c.id === seat.characterId);
      if (at < 0 || characters[at].taken) {
        return { seat: { stage: "pick", cursor: 0 }, effect: null };
      }
      if (pressed.has("confirm")) {
        return { seat: { stage: "busy" }, effect: { kind: "delete", characterId: seat.characterId } };
      }
      return pressed.has("cancel") ? { seat: { stage: "pick", cursor: at }, effect: null } : stay;
    }
    case "sex": {
      if (pressed.has("cancel")) {
        return { seat: { stage: "pick", cursor: seat.make ? rows - 2 : rows - 1 }, effect: null };
      }
      const sex = SEXES[seat.sexIndex];
      if (pressed.has("confirm")) {
        // A new character is asked its name next, and the effect carries the sex chosen. A guest goes on to its clan.
        return seat.make ? { seat, effect: { kind: "askName", sex } } : { seat: { stage: "clan", clanIndex: 0, make: null, sex }, effect: null };
      }
      return step === 0 ? stay : { seat: { ...seat, sexIndex: cycle(seat.sexIndex, step, SEXES.length) }, effect: null };
    }
    case "clan": {
      if (pressed.has("cancel")) {
        return { seat: { stage: "sex", sexIndex: SEXES.indexOf(seat.sex), make: seat.make !== null }, effect: null };
      }
      if (pressed.has("confirm")) {
        return seat.make === null
          ? { seat: { stage: "ready", characterId: null, clanIndex: seat.clanIndex, sex: seat.sex }, effect: null }
          : { seat: { stage: "busy" }, effect: { kind: "create", name: seat.make, clanIndex: seat.clanIndex, sex: seat.sex } };
      }
      return step === 0 ? stay : { seat: { ...seat, clanIndex: cycle(seat.clanIndex, step, CLANS.length) }, effect: null };
    }
    case "ready":
      return pressed.has("cancel") ? { seat: { stage: "pick", cursor: seat.characterId === null ? rows - 1 : Math.max(0, characters.findIndex((c) => c.id === seat.characterId)) }, effect: null } : stay;
  }
}

// The answer to an askName: a good name goes on to the clan choice for the new character, and a refused one leaves the seat on its choices.
export function named(seat: SeatState, name: string | null): { seat: SeatState; message: string } {
  if (seat.stage !== "sex" || !seat.make || name === null) {
    return { seat, message: "" };
  }
  const checked = checkName(name.trim());
  return checked.ok
    ? { seat: { stage: "clan", clanIndex: 0, make: checked.record, sex: SEXES[seat.sexIndex] }, message: "" }
    : { seat, message: `No character made. ${checked.reason}.` };
}

// REQ-TRD-2 (touch-rename-delete): the rename and delete buttons show when the seat is on one of the saved characters (not Make a character or
// Play a guest), and not while a delete is asking or a save is running.
export function seatListActions(seat: SeatState, characters: number): boolean {
  return seat.stage === "pick" && seat.cursor < characters;
}

// REQ-TRD-4: the lobby's hint for rename and delete on a character.
// `keys` are the previous-tab and next-tab keys and buttons as the current layout names them (controls-remap REQ-REMAP-9).
export function characterHint(touch: boolean, keys: { prevKey: string; prevPad: string; nextKey: string; nextPad: string } = { prevKey: "Q", prevPad: "LB", nextKey: "R", nextPad: "RB" }): string {
  return touch
    ? "On a character: RENAME renames it, DELETE deletes it"
    : `On a character: ${keys.prevKey} (${keys.prevPad}) renames it, ${keys.nextKey} (${keys.nextPad}) deletes it`;
}

// What the seat shows after the device's label, for the lobby text.
export function seatText(seat: SeatState, characters: readonly CharacterRecord[], taken: ReadonlySet<string> = new Set()): string {
  switch (seat.stage) {
    case "busy":
      return "Saving...";
    case "sex":
      return `${seat.make ? "New character" : "Guest"}  < ${SEX_LABELS[SEXES[seat.sexIndex]]} >`;
    case "clan":
      return `${seat.make === null ? "Guest" : `New: ${seat.make}`}  ${SEX_LABELS[seat.sex]}  < ${CLANS[seat.clanIndex].name} >`;
    case "ready": {
      const c = characters.find((x) => x.id === seat.characterId);
      return c ? `${characterRowText(c)} (ready)` : `Guest  ${SEX_LABELS[seat.sex]}  ${CLANS[seat.clanIndex].name} (ready)`;
    }
    case "delete": {
      const c = characters.find((x) => x.id === seat.characterId);
      return `Delete ${c?.name ?? ""}? Confirm to delete, cancel to keep it`;
    }
    case "pick": {
      const cursor = Math.min(seat.cursor, characters.length + 1);
      const c = characters[cursor];
      const label = c ? `${characterRowText(c)}${taken.has(c.id) ? " (taken)" : ""}` : cursor === characters.length ? "Make a character" : "Play a guest";
      return `< ${label} >`;
    }
  }
}

// The whelp a seat shows in its preview box in the lobby (UI theme 02, REQ-5): the clan, sex and level of a seat that has chosen a clan or is ready, so
// the drawing is the one the game will draw (a character's own level gives its stage). Null before a clan is chosen.
export function seatPreview(seat: SeatState, characters: readonly CharacterRecord[]): { clanId: string; sex: Sex; level: number } | null {
  if (seat.stage === "clan") {
    return { clanId: CLANS[seat.clanIndex].id, sex: seat.sex, level: 1 };
  }
  if (seat.stage === "ready") {
    const character = seat.characterId === null ? undefined : characters.find((c) => c.id === seat.characterId);
    return character
      ? { clanId: character.clan, sex: character.sex, level: character.stats.level }
      : { clanId: CLANS[seat.clanIndex].id, sex: seat.sex, level: 1 };
  }
  return null;
}
