// Enemy type table (PRD 12, REQ-37). One entry per enemy kind, with the stats every creature of that kind takes.
// The Bestiary tab lists this table in order. Adding a type means adding one entry here. No Phaser import.
// Values are the blob's current numbers, which are placeholders to be tuned in playtesting.
import type { ReactiveAbility } from "./reactive";

export interface EnemyType {
  // The key a creature spawn names (config/creature.ts). Unique.
  id: string;
  // The name shown in the Bestiary.
  name: string;
  // Hit points. The creature is defeated at 0.
  maxHp: number;
  // Damage to the whelp per contact hit, before the whelp's Defence (PRD 11). An armed type deals none (Status effects 02).
  contactDamage: number;
  // An armed type's own Attack, added to its weapon's Attack bonus for each hit (Status effects 02, REQ-117).
  attack: number;
  // The item the type wields, by item id (config/items.ts), which must be a weapon (Status effects 02, REQ-116).
  // Left out, the type is unarmed and deals contact damage.
  weapon?: string;
  // The shields and armour the type wears, by item id (Status effects 03, REQ-122). They give it Defence, which whelp hits
  // pass through, and resistances, which cut the effects that land on it. Each must fill its own slots.
  armour?: readonly string[];
  // The abilities that fire when a whelp's hit lands on it (Monster abilities 01, REQ-MA-1). They react in this order.
  reactive?: readonly ReactiveAbility[];
  // Speed in pixels per second while roaming, and while chasing the whelp.
  roamSpeed: number;
  chaseSpeed: number;
  // The placeholder sprite's body colour (Academy and Trials 10). Left out, the creature takes the default blob
  // colour (entities/Creature.ts). A stop-gap so a boss is easy to tell apart until it has its own art.
  color?: number;
}

export const ENEMY_TYPES: readonly EnemyType[] = [
  { id: "blob", name: "Blob", maxHp: 6, contactDamage: 1, attack: 1, roamSpeed: 20, chaseSpeed: 40 },
  // The boss of the second sample Trial (Academy and Trials 10, REQ-85). It behaves like any creature (roam, engage,
  // contact damage); only its stats and colour differ. Placeholder stats, to be tuned in playtesting.
  // It wields a pike (Status effects 02, placeholder), so it swings from up to the pike's Range instead of bumping.
  { id: "brute", name: "Brute", maxHp: 30, contactDamage: 3, attack: 3, roamSpeed: 15, chaseSpeed: 35, color: 0xb04ad8, weapon: "pike", armour: ["leather-vest"] },
];
