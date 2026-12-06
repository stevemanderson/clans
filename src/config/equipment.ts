// Equipment slots and the whelp's starting loadout (PRD 16). No Phaser import, so state code can read them too.
// Adding a slot is one entry in EQUIPMENT_SLOTS. The layout fields place its box around the whelp's preview, like a paper doll
// (Inventory preview, REQ-PREVIEW-6): `col` and `span` are in columns of DOLL_COLS from the bag's right edge, and `row` is the line it sits
// on. Head is above the preview, the hands either side of it, chest, legs and feet below. Only the layout reads those three fields;
// the rules read the id.

export interface EquipmentSlotDef {
  id: string;
  // The label shown on the slot.
  name: string;
  // Layout only: the column the box starts in, and how many columns it spans, around the preview.
  col: number;
  span: number;
  // Layout only: the row the box sits on, counted from the top.
  row: number;
}

export const EQUIPMENT_SLOTS: readonly EquipmentSlotDef[] = [
  { id: "head", name: "Head", col: 1, span: 2, row: 0 },
  { id: "weapon", name: "Weapon", col: 0, span: 1, row: 2 },
  { id: "offHand", name: "Off-hand", col: 3, span: 1, row: 2 },
  { id: "chest", name: "Chest", col: 1, span: 2, row: 4 },
  { id: "legs", name: "Legs", col: 1, span: 2, row: 5 },
  { id: "feet", name: "Feet", col: 1, span: 2, row: 6 },
];

// The columns the slots and the preview are placed in, and where the preview sits among them (Inventory preview, REQ-PREVIEW-6).
export const DOLL_COLS = 4;
export const PREVIEW_PLACE = { col: 1, span: 2, row: 1, rows: 3 } as const;

// The order gear is drawn over the whelp, bottom first (Inventory preview, REQ-PREVIEW-2): the weapon above the hands, the helmet above the head.
export const GEAR_LAYER_ORDER: readonly string[] = ["feet", "legs", "chest", "offHand", "weapon", "head"];

// The items the whelp starts with (REQ-61). The sword goes in the bag. The bow is equipped in both hands.
export const START_BAG_ITEM_IDS: readonly string[] = ["sword"];
export const START_EQUIPPED_ITEM_IDS: readonly string[] = ["bow"];
