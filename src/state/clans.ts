// Clan rules (Clans 01). Pure functions with no Phaser import, so they can be checked without a renderer.
import { Clan, CLANS } from "../config/clans";

// Checks the clan table at startup (REQ-124): at least one clan, and no two share an id.
export function validateClans(clans: readonly Clan[] = CLANS): void {
  if (clans.length === 0) {
    throw new Error("The clan table is empty. Add at least one clan in config/clans.ts.");
  }
  const seen = new Set<string>();
  for (const c of clans) {
    if (seen.has(c.id)) {
      throw new Error(`Clan "${c.id}" is listed twice. Remove the duplicate in config/clans.ts.`);
    }
    seen.add(c.id);
  }
}

// The clan with this id. Throws when there is none: a party member's clan always comes from the table.
export function findClan(id: string, clans: readonly Clan[] = CLANS): Clan {
  const found = clans.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Unknown clan "${id}". Name a clan in config/clans.ts.`);
  }
  return found;
}

// One joined lobby slot's clan choice (REQ-125). An open slot has none (undefined).
export interface ClanChoice {
  // Index into the clan table.
  clanIndex: number;
  // True once its device has confirmed the clan.
  locked: boolean;
}

// The inputs a slot reads this frame, by press, not hold.
export interface ClanChoicePresses {
  has(action: string): boolean;
}

// Moves one slot a frame on (the lobby state diagram in the PRD). An open slot joins on confirm and starts choosing the
// first clan, unlocked: the join press is not also a lock, so locking needs a later press. While choosing, left and right
// cycle the clans, wrapping at either end, and confirm locks. While locked, cancel unlocks and nothing else does anything.
// The join cap and an unplugged joystick are the lobby's to handle.
export function stepClanChoice(choice: ClanChoice, pressed: ClanChoicePresses, clanCount?: number): ClanChoice;
export function stepClanChoice(choice: undefined, pressed: ClanChoicePresses, clanCount?: number): ClanChoice | undefined;
export function stepClanChoice(
  choice: ClanChoice | undefined,
  pressed: ClanChoicePresses,
  clanCount: number = CLANS.length,
): ClanChoice | undefined {
  if (!choice) {
    return pressed.has("confirm") ? { clanIndex: 0, locked: false } : undefined;
  }
  if (choice.locked) {
    return pressed.has("cancel") ? { ...choice, locked: false } : choice;
  }
  if (pressed.has("confirm")) {
    return { ...choice, locked: true };
  }
  const step = (pressed.has("right") ? 1 : 0) - (pressed.has("left") ? 1 : 0);
  if (step === 0) {
    return choice;
  }
  return { ...choice, clanIndex: (choice.clanIndex + step + clanCount) % clanCount };
}

// A slot's clan text: `< Shadow >` while choosing, `Shadow (ready)` once locked (REQ-125).
export function clanChoiceText(choice: ClanChoice, clans: readonly Clan[] = CLANS): string {
  const name = clans[choice.clanIndex].name;
  return choice.locked ? `${name} (ready)` : `< ${name} >`;
}
