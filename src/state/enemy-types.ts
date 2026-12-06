// Enemy type rules (PRD 12). Pure functions with no Phaser import.
import { CREATURE_SIZE } from "../config/creature";
import { ENEMY_TYPES, EnemyType } from "../config/enemy-types";
import { ITEM_TYPES, ITEMS, ItemDef, ItemTypeDef } from "../config/items";
import { WEAPONS, WeaponDef } from "../config/weapons";
import { abilityLines, validateReactive } from "./reactive";
import type { RowSpec } from "./menuRows";

// The type a spawn names. Throws at startup when no entry has that id, so a bad spawn never becomes a creature with missing stats (PRD 12, edge cases).
export function findEnemyType(id: string, types: readonly EnemyType[] = ENEMY_TYPES): EnemyType {
  const found = types.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown enemy type "${id}". Name a type in config/enemy-types.ts, or fix the spawn that names it (config/creature.ts or config/trials.ts).`);
  }
  return found;
}

// A type's art must name a plain sheet and have a whole, positive frame size and step (Drupal art, REQ-DR-2). The sheet files themselves are checked
// by the loader (art/loadMonsterSheets.ts), which names the file.
// The side of a type's square hitbox: its own, or the default creature size.
export function hitboxOf(t: EnemyType): number {
  return t.hitboxPx ?? CREATURE_SIZE;
}

export function validateEnemyArt(t: EnemyType): void {
  if (t.hitboxPx !== undefined && !(Number.isInteger(t.hitboxPx) && t.hitboxPx > 0 && t.hitboxPx % 2 === 0)) {
    throw new Error(`Enemy type "${t.id}" has a hitbox of ${t.hitboxPx}; it must be a whole, even number of pixels. Fix it in config/enemy-types.ts.`);
  }
  if (t.art === undefined) {
    return;
  }
  const { sheet, size, walkFramePx } = t.art;
  if (hitboxOf(t) > size) {
    throw new Error(`Enemy type "${t.id}" has a hitbox of ${hitboxOf(t)}, bigger than its ${size} px art. Fix it in config/enemy-types.ts.`);
  }
  if (!/^[a-z0-9-]+$/.test(sheet)) {
    throw new Error(`Enemy type "${t.id}" names the sheet "${sheet}", which is not a plain file name. Fix its art in config/enemy-types.ts.`);
  }
  if (!Number.isInteger(size) || size <= 0) {
    throw new Error(`Enemy type "${t.id}" has an art size of ${size}; it must be a whole number of pixels. Fix its art in config/enemy-types.ts.`);
  }
  if (!(typeof walkFramePx === "number" && walkFramePx > 0)) {
    throw new Error(`Enemy type "${t.id}" has a walk step of ${walkFramePx}; it must be more than 0. Fix its art in config/enemy-types.ts.`);
  }
}

// Checks the type table at startup: no two entries share an id, so a spawn's name means exactly one type (PRD 12).
// An armed type's weapon must be an item that is a weapon, and its Attack a number (Status effects 02, REQ-116). Every error
// names the type.
export function validateEnemyTypes(
  types: readonly EnemyType[] = ENEMY_TYPES,
  items: readonly ItemDef[] = ITEMS,
  weapons: readonly WeaponDef[] = WEAPONS,
  itemTypes: readonly ItemTypeDef[] = ITEM_TYPES,
): void {
  const seen = new Set<string>();
  for (const t of types) {
    if (seen.has(t.id)) {
      throw new Error(`Enemy type "${t.id}" is listed twice. Remove the duplicate in config/enemy-types.ts.`);
    }
    seen.add(t.id);
    if (!(typeof t.attack === "number" && Number.isFinite(t.attack) && t.attack >= 0)) {
      throw new Error(`Enemy type "${t.id}" needs an Attack of 0 or more. Set it in config/enemy-types.ts.`);
    }
    validateEnemyArt(t);
    validateEnemyArmour(t, items, itemTypes);
    validateReactive(t);
    if (t.weapon === undefined) {
      continue;
    }
    const item = items.find((i) => i.id === t.weapon);
    if (!item) {
      throw new Error(`Enemy type "${t.id}" wields "${t.weapon}", which is not an item. Name an item in config/items.ts.`);
    }
    if (item.weaponId === undefined) {
      throw new Error(`Enemy type "${t.id}" wields "${t.weapon}", which is not a weapon. Name a weapon item in config/enemy-types.ts.`);
    }
    if (!weapons.some((w) => w.id === item.weaponId)) {
      throw new Error(`Enemy type "${t.id}" wields "${t.weapon}", whose weapon "${item.weaponId}" is not in config/weapons.ts. Fix the item in config/items.ts.`);
    }
  }
}

// An armoured type's armour (Status effects 03, REQ-122): each id is an item that is a shield or armour (it fills slots and
// is not a weapon), and no two fill the same slot. Every error names the type.
function validateEnemyArmour(t: EnemyType, items: readonly ItemDef[], itemTypes: readonly ItemTypeDef[]): void {
  const filled = new Map<string, string>();
  for (const id of t.armour ?? []) {
    const item = items.find((i) => i.id === id);
    if (!item) {
      throw new Error(`Enemy type "${t.id}" wears "${id}", which is not an item. Name an item in config/items.ts.`);
    }
    const slots = itemTypes.find((type) => type.id === item.type)?.slots ?? [];
    if (slots.length === 0 || item.weaponId !== undefined) {
      throw new Error(`Enemy type "${t.id}" wears "${id}", which is not a shield or armour. Fix config/enemy-types.ts.`);
    }
    for (const slot of slots) {
      const other = filled.get(slot);
      if (other) {
        throw new Error(`Enemy type "${t.id}" wears "${other}" and "${id}" in the same ${slot} slot. Fix config/enemy-types.ts.`);
      }
      filled.set(slot, id);
    }
  }
}

// The items an armoured type wears (Status effects 03), or none. validateEnemyTypes rules out a bad id at startup.
export function enemyArmour(t: EnemyType, items: readonly ItemDef[] = ITEMS): ItemDef[] {
  return (t.armour ?? []).flatMap((id) => items.filter((i) => i.id === id));
}

// The weapon an armed type wields, or null when it is unarmed (Status effects 02). validateEnemyTypes rules out a bad item
// at startup.
export function enemyWeapon(t: EnemyType, items: readonly ItemDef[] = ITEMS, weapons: readonly WeaponDef[] = WEAPONS): WeaponDef | null {
  if (t.weapon === undefined) {
    return null;
  }
  const weaponId = items.find((i) => i.id === t.weapon)?.weaponId;
  return weapons.find((w) => w.id === weaponId) ?? null;
}

// Column width of the labels in the Bestiary, so the values line up in the monospace font.
const LABEL_WIDTH = 16;

// What the Bestiary shows in place of an unseen type's name and each of its stats (PRD 12b, REQ-100).
export const UNSEEN_TEXT = "???";

// The Bestiary's text: each type's name, then its stats indented under it. Speed is two numbers, roam and chase (PRD 12, edge cases).
// Types are separated by a blank line. A type the group has not defeated yet (not in `seen`, by type id) shows "???" for its
// name and every stat, in the same rows, so revealing a type does not change the tab's height (PRD 12b, REQ-100).
export function bestiaryLines(types: readonly EnemyType[], seen: ReadonlySet<string>): string[] {
  return types.flatMap((t, i) => {
    const known = seen.has(t.id);
    const entry = [
      known ? t.name : UNSEEN_TEXT,
      `  ${"Max HP".padEnd(LABEL_WIDTH)}${known ? t.maxHp : UNSEEN_TEXT}`,
      // An armed type deals no contact damage (Status effects 02, REQ-117), so its row reads None.
      `  ${"Contact damage".padEnd(LABEL_WIDTH)}${known ? (t.weapon === undefined ? t.contactDamage : "None") : UNSEEN_TEXT}`,
      `  ${"Speed".padEnd(LABEL_WIDTH)}${known ? `${t.roamSpeed} roam / ${t.chaseSpeed} chase` : UNSEEN_TEXT}`,
      // The weapon, by its item name, or None (Status effects 02, REQ-119). Every type has the row, so the height is fixed.
      `  ${"Weapon".padEnd(LABEL_WIDTH)}${known ? weaponName(t) : UNSEEN_TEXT}`,
      // What it wears, by item name, or None (Status effects 03, REQ-122).
      `  ${"Armour".padEnd(LABEL_WIDTH)}${known ? armourNames(t) : UNSEEN_TEXT}`,
      // Its reactive abilities, one line each with what it does (Monster abilities 01, REQ-MA-8). A type with none reads None.
      ...abilityRows(t, known),
    ];
    return i === 0 ? entry : ["", ...entry];
  });
}

// One type's Bestiary rows (UI theme 02; Bestiary grid, REQ-BEST-4): its name, then its stats as label and value rows. A type not seen shows
// "???" in muted rows. Every type has the same rows except Abilities, which has a row for each ability line (a type not seen has one), so
// the page reserves the tallest entry's height rather than relying on equal counts. An ability's lines after the first have no label.
export function bestiaryEntryRows(t: EnemyType, seen: ReadonlySet<string>): RowSpec[] {
  const known = seen.has(t.id);
  const tone = known ? "text" : "muted";
  const row = (label: string, value: string | number): RowSpec => ({ kind: "row", label, value: known ? String(value) : UNSEEN_TEXT, tone });
  const abilities = known ? abilityLines(t) : [];
  const abilityRows: RowSpec[] =
    !known || abilities.length === 0
      ? [row("Abilities", "None")]
      : abilities.map((line, n): RowSpec => ({ kind: "row", label: n === 0 ? "Abilities" : "", value: line, tone }));
  return [
    { kind: "line", text: known ? t.name : UNSEEN_TEXT, tone: known ? "accent" : "muted" },
    row("Max HP", t.maxHp),
    row("Contact damage", t.weapon === undefined ? t.contactDamage : "None"),
    row("Speed", `${t.roamSpeed} roam / ${t.chaseSpeed} chase`),
    row("Weapon", weaponName(t)),
    row("Armour", armourNames(t)),
    ...abilityRows,
  ];
}

// The whole Bestiary as rows: every type's entry with a rule between types. The page shows one entry at a time, so it does not use this; it is
// kept as the whole-list form that tests/bestiary-rows.test.ts compares with `bestiaryLines`, so the two renderings of the table cannot drift.
export function bestiaryRows(types: readonly EnemyType[], seen: ReadonlySet<string>): RowSpec[] {
  return types.flatMap((t, i) => {
    const entry = bestiaryEntryRows(t, seen);
    return i === 0 ? entry : [{ kind: "rule" }, ...entry];
  });
}

// How many of the types the group has seen, counting only types in the table (Bestiary grid, REQ-BEST-7).
export function seenCount(types: readonly EnemyType[], seen: ReadonlySet<string>): number {
  return types.filter((t) => seen.has(t.id)).length;
}

function abilityRows(t: EnemyType, known: boolean): string[] {
  const label = "Abilities".padEnd(LABEL_WIDTH);
  if (!known) {
    return [`  ${label}${UNSEEN_TEXT}`];
  }
  const lines = abilityLines(t);
  return lines.length === 0 ? [`  ${label}None`] : lines.map((line, i) => `  ${i === 0 ? label : " ".repeat(LABEL_WIDTH)}${line}`);
}

function armourNames(t: EnemyType): string {
  const names = enemyArmour(t).map((i) => i.name);
  return names.length > 0 ? names.join(", ") : "None";
}

function weaponName(t: EnemyType): string {
  return t.weapon === undefined ? "None" : (ITEMS.find((i) => i.id === t.weapon)?.name ?? t.weapon);
}

// The group's seen enemy types, by type id, with one more (PRD 12b, REQ-99, REQ-101). A new set, so the caller's is
// unchanged; a type already seen gives back an equal set.
export function markSeen(seen: ReadonlySet<string>, typeId: string): ReadonlySet<string> {
  return seen.has(typeId) ? seen : new Set([...seen, typeId]);
}
