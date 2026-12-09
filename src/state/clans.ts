// Clan rules (Clans 01, Clans 02). Pure functions with no Phaser import, so they can be checked without a renderer.
import { Clan, CLAN_ATTRIBUTE_KINDS, ClanAttribute, CLANS } from "../config/clans";
import { EffectDef, EFFECT_VERBS } from "../config/effects";
import { WEAPONS, WeaponDef } from "../config/weapons";
import { SKILLS, SkillDef } from "../config/skills";
import { validateEffect } from "./effects";

// Checks the clan table at startup (REQ-124): at least one clan, and no two share an id. Each clan's attributes are
// checked too (Clans 02, REQ-128): a known kind, a valid effect, known weapon ids and a multiplier above 0. Every error
// names the clan. Its skills, if any, must be in the skill table, each listed once (Raise Dead 02, REQ-169).
export function validateClans(clans: readonly Clan[] = CLANS, weapons: readonly WeaponDef[] = WEAPONS, skills: readonly SkillDef[] = SKILLS): void {
  if (clans.length === 0) {
    throw new Error("The clan table is empty. Add at least one clan in config/clans.ts.");
  }
  const seen = new Set<string>();
  for (const c of clans) {
    if (seen.has(c.id)) {
      throw new Error(`Clan "${c.id}" is listed twice. Remove the duplicate in config/clans.ts.`);
    }
    seen.add(c.id);
    for (const attr of c.attributes ?? []) {
      validateClanAttribute(attr, `Clan ${c.name} in config/clans.ts`, weapons);
    }
    // Raise Dead 02, REQ-169: the clan's skills, when it names any, are a list of known ids with no repeat.
    if (c.skills !== undefined && !Array.isArray(c.skills)) {
      throw new Error(`Clan ${c.name} in config/clans.ts needs its skills as a list of skill ids.`);
    }
    const named = new Set<string>();
    for (const id of c.skills ?? []) {
      if (!skills.some((s) => s.id === id)) {
        throw new Error(`Clan ${c.name} in config/clans.ts names the unknown skill "${String(id)}". Add it to config/skills.ts.`);
      }
      if (named.has(id)) {
        throw new Error(`Clan ${c.name} in config/clans.ts lists the skill "${id}" twice. Remove the duplicate.`);
      }
      named.add(id);
    }
  }
}

// Also checks a passive's effect (Skill tree 04). `owner` starts every error, e.g. `Clan Shadow in config/clans.ts`.
export function validateClanAttribute(attr: ClanAttribute, owner: string, weapons: readonly WeaponDef[]): void {
  const kind = (attr as { kind?: unknown } | null)?.kind;
  if (!CLAN_ATTRIBUTE_KINDS.includes(kind as ClanAttribute["kind"])) {
    throw new Error(`${owner} has an attribute of unknown kind "${String(kind)}". Use ${CLAN_ATTRIBUTE_KINDS.map((k) => `"${k}"`).join(" or ")}.`);
  }
  if (attr.kind === "on-hit-effect") {
    if (typeof attr.effect !== "object" || attr.effect === null) {
      throw new Error(`${owner} has an on-hit effect with no effect. Build one with poison(), freeze() or lightning().`);
    }
    validateEffect(attr.effect, owner);
    if (attr.effect.kind === "haste") {
      throw new Error(`${owner} has a haste on-hit effect. Only a support skill can apply haste.`);
    }
    return;
  }
  if (attr.kind === "skill-cooldown") {
    if (!(typeof attr.reduction === "number" && Number.isFinite(attr.reduction) && attr.reduction >= 0.01 && attr.reduction < 1)) {
      throw new Error(`${owner} has a skill cooldown share that is not a number from 0.01 up to, but not including, 1.`);
    }
    return;
  }
  if (attr.kind === "minion-life") {
    if (!(typeof attr.increase === "number" && Number.isFinite(attr.increase) && attr.increase >= 0.01)) {
      throw new Error(`${owner} has a minion life share that is not a number of at least 0.01.`);
    }
    return;
  }
  if (!Array.isArray(attr.weapons) || attr.weapons.length === 0) {
    throw new Error(`${owner} has a weapon bonus that names no weapon.`);
  }
  for (const id of attr.weapons) {
    if (!weapons.some((w) => w.id === id)) {
      throw new Error(`${owner} has a weapon bonus for unknown weapon "${id}". Name a weapon in config/weapons.ts.`);
    }
  }
  if (!(typeof attr.multiplier === "number" && Number.isFinite(attr.multiplier) && attr.multiplier > 0)) {
    throw new Error(`${owner} has a weapon bonus multiplier that is not a number above 0.`);
  }
}

// The weapon's Attack bonus for a whelp of this clan (REQ-130): each weapon bonus that names the weapon multiplies it,
// rounded down once at the end. The whelp's base Attack is not touched.
export function clanAttackBonus(clan: Clan, weapon: WeaponDef): number {
  let multiplier = 1;
  for (const attr of clan.attributes) {
    if (attr.kind === "weapon-bonus" && attr.weapons.includes(weapon.id)) {
      multiplier *= attr.multiplier;
    }
  }
  return Math.floor(weapon.attackBonus * multiplier);
}

// The effects a whelp of this clan rolls on every hit it lands, apart from its weapon's (REQ-129).
export function clanHitEffects(clan: Clan): EffectDef[] {
  return clan.attributes.flatMap((attr) => (attr.kind === "on-hit-effect" ? [attr.effect] : []));
}

// The skill as a whelp of this clan uses it (REQ-MS-5): a copy with the cooldown shortened by each skill-cooldown attribute. The charge
// time and the table are untouched, and a clan with no such attribute gets the same def back.
export function clanSkillDef<T extends { cooldownSec: number }>(clan: Clan, def: T): T {
  let factor = 1;
  let shortened = false;
  for (const attr of clan.attributes) {
    if (attr.kind === "skill-cooldown") {
      factor *= 1 - attr.reduction;
      shortened = true;
    }
  }
  return shortened ? { ...def, cooldownSec: def.cooldownSec * factor } : def;
}

// How long a minion of a whelp of this clan lives (REQ-MS-14): the base life lengthened by each minion-life attribute, rounded up once at the
// end. A clan with no such attribute gets the base back.
export function clanMinionLife(clan: Clan, baseSec: number): number {
  let factor = 1;
  for (const attr of clan.attributes) {
    if (attr.kind === "minion-life") {
      factor += attr.increase;
    }
  }
  return factor === 1 ? baseSec : Math.ceil(baseSec * factor - 1e-9);
}

// The clan's attributes as the Stats tab lists them (REQ-128), e.g. "25% chance to poison on hit" and
// "Sword and pike +50% Attack bonus".
export function clanAttributeLines(clan: Clan, weapons: readonly WeaponDef[] = WEAPONS): string[] {
  return clan.attributes.map((attr) => {
    if (attr.kind === "on-hit-effect") {
      return `${percent(attr.effect.chance)}% chance to ${EFFECT_VERBS[attr.effect.kind]} on hit`;
    }
    if (attr.kind === "skill-cooldown") {
      return `Skill cooldown -${percent(attr.reduction)}%`;
    }
    if (attr.kind === "minion-life") {
      return `Minion life +${percent(attr.increase)}%`;
    }
    const names = attr.weapons.map((id, i) => {
      const name = weapons.find((w) => w.id === id)?.name ?? id;
      return i === 0 ? name : name.toLowerCase();
    });
    const sign = attr.multiplier >= 1 ? "+" : "-";
    return `${joinNames(names)} ${sign}${Math.abs(percent(attr.multiplier - 1))}% Attack bonus`;
  });
}

function percent(fraction: number): number {
  return Math.round(fraction * 100);
}

// "Sword", "Sword and pike", "Sword, pike and bow".
function joinNames(names: readonly string[]): string {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// The clan with this id. Throws when there is none: a party member's clan always comes from the table.
export function findClan(id: string, clans: readonly Clan[] = CLANS): Clan {
  const found = clans.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Unknown clan "${id}". Name a clan in config/clans.ts.`);
  }
  return found;
}

// The skill ids a clan's whelps can hold, in order (Raise Dead 02, REQ-169). Empty for a clan with no skill.
export function clanSkillIds(clan: Pick<Clan, "skills">): readonly string[] {
  return clan.skills ?? [];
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
