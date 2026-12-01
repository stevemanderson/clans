// Enemy type table (PRD 12, REQ-37). One entry per enemy kind, with the stats every creature of that kind takes.
// The Bestiary tab lists this table in order. Adding a type means adding one entry here. No Phaser import.
// Values are the blob's current numbers, which are placeholders to be tuned in playtesting.

export interface EnemyType {
  // The key a creature spawn names (config/creature.ts). Unique.
  id: string;
  // The name shown in the Bestiary.
  name: string;
  // Hit points. The creature is defeated at 0.
  maxHp: number;
  // Damage to the whelp per contact hit, before the whelp's Defence (PRD 11).
  contactDamage: number;
  // Speed in pixels per second while roaming, and while chasing the whelp.
  roamSpeed: number;
  chaseSpeed: number;
  // The placeholder sprite's body colour (Academy and Trials 10). Left out, the creature takes the default blob
  // colour (entities/Creature.ts). A stop-gap so a boss is easy to tell apart until it has its own art.
  color?: number;
}

export const ENEMY_TYPES: readonly EnemyType[] = [
  { id: "blob", name: "Blob", maxHp: 6, contactDamage: 1, roamSpeed: 20, chaseSpeed: 40 },
  // The boss of the second sample Trial (Academy and Trials 10, REQ-85). It behaves like any creature (roam, engage,
  // contact damage); only its stats and colour differ. Placeholder stats, to be tuned in playtesting.
  { id: "brute", name: "Brute", maxHp: 30, contactDamage: 3, roamSpeed: 15, chaseSpeed: 35, color: 0xb04ad8 },
];
