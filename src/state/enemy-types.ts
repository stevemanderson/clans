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

// The Bestiary's text: each type's name, then its stats indented under it. Speed is two numbers, roam and chase (PRD 12, edge cases).
// Types are separated by a blank line.
export function bestiaryLines(types: readonly EnemyType[]): string[] {
  return types.flatMap((t, i) => {
    const entry = [
      t.name,
      `  ${"Max HP".padEnd(LABEL_WIDTH)}${t.maxHp}`,
      `  ${"Contact damage".padEnd(LABEL_WIDTH)}${t.contactDamage}`,
      `  ${"Speed".padEnd(LABEL_WIDTH)}${t.roamSpeed} roam / ${t.chaseSpeed} chase`,
    ];
    return i === 0 ? entry : ["", ...entry];
  });
}
