// Enemy type rules (PRD 12). Pure functions with no Phaser import.
import { ENEMY_TYPES, EnemyType } from "../config/enemy-types";
import { ITEMS, ItemDef } from "../config/items";
import { WEAPONS, WeaponDef } from "../config/weapons";

// The type a spawn names. Throws at startup when no entry has that id, so a bad spawn never becomes a creature with missing stats (PRD 12, edge cases).
export function findEnemyType(id: string, types: readonly EnemyType[] = ENEMY_TYPES): EnemyType {
  const found = types.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown enemy type "${id}". Name a type in config/enemy-types.ts, or fix the spawn that names it (config/creature.ts or config/trials.ts).`);
  }
  return found;
}

// Checks the type table at startup: no two entries share an id, so a spawn's name means exactly one type (PRD 12).
// An armed type's weapon must be an item that is a weapon, and its Attack a number (Status effects 02, REQ-116). Every error
// names the type.
export function validateEnemyTypes(
  types: readonly EnemyType[] = ENEMY_TYPES,
  items: readonly ItemDef[] = ITEMS,
  weapons: readonly WeaponDef[] = WEAPONS,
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
    ];
    return i === 0 ? entry : ["", ...entry];
  });
}

function weaponName(t: EnemyType): string {
  return t.weapon === undefined ? "None" : (ITEMS.find((i) => i.id === t.weapon)?.name ?? t.weapon);
}

// The group's seen enemy types, by type id, with one more (PRD 12b, REQ-99, REQ-101). A new set, so the caller's is
// unchanged; a type already seen gives back an equal set.
export function markSeen(seen: ReadonlySet<string>, typeId: string): ReadonlySet<string> {
  return seen.has(typeId) ? seen : new Set([...seen, typeId]);
}
