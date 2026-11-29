// Loot and inventory constants (PRD 09). No Phaser import, so state code can read them too.
// The item name is a placeholder, to be changed with the art.

export interface ItemDef {
  id: string;
  name: string;
}

// The one item a defeated creature drops (REQ-26). A chance-based drop is a later slice.
export const LOOT_ITEM: ItemDef = { id: "whelp-scale", name: "Whelp scale" };

// How many of the loot item each defeat adds (REQ-26).
export const LOOT_PER_DEFEAT = 1;
