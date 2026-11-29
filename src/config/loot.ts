// Loot constants (PRD 09). No Phaser import, so state code can read them too.
// The item definitions are in config/items.ts (PRD 16).
import { itemDef, ItemDef } from "./items";

// The one item a defeated creature drops (REQ-26). A chance-based drop is a later slice.
export const LOOT_ITEM: ItemDef = itemDef("whelp-scale");

// How many of the loot item each defeat adds (REQ-26).
export const LOOT_PER_DEFEAT = 1;
