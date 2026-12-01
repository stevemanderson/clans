// Enemy type rules (PRD 12). Pure functions with no Phaser import.
import { ENEMY_TYPES, EnemyType } from "../config/enemy-types";

// The type a spawn names. Throws at startup when no entry has that id, so a bad spawn never becomes a creature with missing stats (PRD 12, edge cases).
export function findEnemyType(id: string, types: readonly EnemyType[] = ENEMY_TYPES): EnemyType {
  const found = types.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown enemy type "${id}". Name a type in config/enemy-types.ts, or fix the spawn that names it (config/creature.ts or config/trials.ts).`);
  }
  return found;
}

// Checks the type table at startup: no two entries share an id, so a spawn's name means exactly one type (PRD 12).
export function validateEnemyTypes(types: readonly EnemyType[] = ENEMY_TYPES): void {
  const seen = new Set<string>();
  for (const t of types) {
    if (seen.has(t.id)) {
      throw new Error(`Enemy type "${t.id}" is listed twice. Remove the duplicate in config/enemy-types.ts.`);
    }
    seen.add(t.id);
  }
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
      `  ${"Contact damage".padEnd(LABEL_WIDTH)}${known ? t.contactDamage : UNSEEN_TEXT}`,
      `  ${"Speed".padEnd(LABEL_WIDTH)}${known ? `${t.roamSpeed} roam / ${t.chaseSpeed} chase` : UNSEEN_TEXT}`,
    ];
    return i === 0 ? entry : ["", ...entry];
  });
}

// The group's seen enemy types, by type id, with one more (PRD 12b, REQ-99, REQ-101). A new set, so the caller's is
// unchanged; a type already seen gives back an equal set.
export function markSeen(seen: ReadonlySet<string>, typeId: string): ReadonlySet<string> {
  return seen.has(typeId) ? seen : new Set([...seen, typeId]);
}
