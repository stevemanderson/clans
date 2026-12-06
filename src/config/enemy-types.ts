// Enemy type table (PRD 12, REQ-37). One entry per enemy kind, with the stats every creature of that kind takes.
// The Bestiary tab lists this table in order. Adding a type means adding one entry here. No Phaser import.
// Values are the blob's current numbers, which are placeholders to be tuned in playtesting.
import type { ReactiveAbility } from "./reactive";

// A type's real art (Drupal art, REQ-DR-2): its sheet, `public/art/monsters/<sheet>.png` and `.json` (the source is `art/monsters/<sheet>.aseprite`), the
// side of its square frames in pixels, and the distance it walks for each of its four walk frames. The drawing faces left and is flipped to face right.
// A type with no art keeps the placeholder sprite.
export interface EnemyArt {
  sheet: string;
  size: number;
  walkFramePx: number;
}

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
  // The side of the type's square hitbox in pixels, for walls, contact, shots and the glow. Left out, it is CREATURE_SIZE (config/creature.ts).
  // A type with big art sets it to the body of the drawing (Drupal art, REQ-DR-5).
  hitboxPx?: number;
  // The type's real art, if it has any (above). The placeholder colour above is still used for the Bestiary's text and by other code.
  art?: EnemyArt;
}

export const ENEMY_TYPES: readonly EnemyType[] = [
  { id: "blob", name: "Blob", maxHp: 6, contactDamage: 1, attack: 1, roamSpeed: 20, chaseSpeed: 40 },
  // The boss of the second sample Trial (Academy and Trials 10, REQ-85). It behaves like any creature (roam, engage,
  // contact damage); only its stats and colour differ. Placeholder stats, to be tuned in playtesting.
  // It wields a pike (Status effects 02, placeholder), so it swings from up to the pike's Range instead of bumping.
  { id: "brute", name: "Brute", maxHp: 30, contactDamage: 3, attack: 3, roamSpeed: 15, chaseSpeed: 35, color: 0xb04ad8, weapon: "pike", armour: ["leather-vest"], hitboxPx: 24,
    art: { sheet: "brute", size: 64, walkFramePx: 4 } },
  // The designer's eight monsters (Monster abilities 02, REQ-MA-10 to REQ-MA-13). All are unarmed, so they use contact damage and the existing
  // creature behaviour. Stats, colours and ability numbers are placeholders, to be tuned in playtesting; each colour is told apart from the others,
  // the whelp colours, the effect tints and the clans' (tests/monsters.test.ts).
  // Drupal: a common enemy that freezes whoever hits it.
  { id: "drupal", name: "Drupal", maxHp: 8, contactDamage: 1, attack: 1, roamSpeed: 20, chaseSpeed: 40, color: 0x00f0f0, reactive: [{ kind: "prismatic", triggers: ["physical", "magic"], chance: 0.3, cooldownSec: 6, effect: "freeze" }], hitboxPx: 24,
    art: { sheet: "drupal", size: 48, walkFramePx: 4 } },
  // Chack: a mid enemy that strikes back.
  { id: "chack", name: "Chack", maxHp: 10, contactDamage: 2, attack: 2, roamSpeed: 25, chaseSpeed: 45, color: 0xc00050, reactive: [{ kind: "counteract", triggers: ["physical", "magic"], chance: 0.3, cooldownSec: 5 }] },
  // Gaul: a slow, tough enemy with no ability yet.
  { id: "gaul", name: "Gaul", maxHp: 12, contactDamage: 2, attack: 2, roamSpeed: 15, chaseSpeed: 35, color: 0x409000 },
  // Floss: a fast, fragile enemy with no ability yet.
  { id: "floss", name: "Floss", maxHp: 5, contactDamage: 1, attack: 1, roamSpeed: 35, chaseSpeed: 60, color: 0xf000b0 },
  // Crackle: a tough enemy that guards itself when hit.
  { id: "crackle", name: "Crackle", maxHp: 14, contactDamage: 1, attack: 1, roamSpeed: 15, chaseSpeed: 30, color: 0xb0f000, reactive: [{ kind: "recoil", triggers: ["physical", "magic", "status"], chance: 0.4, cooldownSec: 8 }] },
  // Vazeen: a hard-hitting enemy that strikes back.
  { id: "vazeen", name: "Vazeen", maxHp: 10, contactDamage: 2, attack: 3, roamSpeed: 20, chaseSpeed: 40, color: 0x0000f0, reactive: [{ kind: "counteract", triggers: ["physical", "magic"], chance: 0.3, cooldownSec: 5 }] },
  // Dexin: a quick enemy with no ability yet.
  { id: "dexin", name: "Dexin", maxHp: 7, contactDamage: 2, attack: 2, roamSpeed: 30, chaseSpeed: 55, color: 0x00f070 },
  // Tolpead: the toughest of the eight, which guards itself when hit.
  { id: "tolpead", name: "Tolpead", maxHp: 20, contactDamage: 2, attack: 2, roamSpeed: 15, chaseSpeed: 30, color: 0x00f000, reactive: [{ kind: "recoil", triggers: ["physical", "magic", "status"], chance: 0.4, cooldownSec: 8 }] },
];
