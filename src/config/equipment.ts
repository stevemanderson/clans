// Equipment slots and the whelp's starting loadout (PRD 16). No Phaser import, so state code can read them too.
// Adding a slot is one entry in EQUIPMENT_SLOTS. The layout fields place its box on the status screen: `col` and `span` are in
// half-column units from the bag's right edge, and `row` is the line it sits on. The hands row is the weapon and off-hand slots,
// which share row 1 (REQ-57). Only the layout reads those three fields; the rules read the id.

export interface EquipmentSlotDef {
  id: string;
  // The label shown on the slot.
  name: string;
  // Layout only: the column the box starts in, and how many columns it spans, on the status screen.
  col: number;
  span: number;
  // Layout only: the row the box sits on, counted from the top.
  row: number;
}

export const EQUIPMENT_SLOTS: readonly EquipmentSlotDef[] = [
  { id: "head", name: "Head", col: 0, span: 2, row: 0 },
  { id: "weapon", name: "Weapon", col: 0, span: 1, row: 1 },
  { id: "offHand", name: "Off-hand", col: 1, span: 1, row: 1 },
  { id: "chest", name: "Chest", col: 0, span: 2, row: 2 },
  { id: "legs", name: "Legs", col: 0, span: 2, row: 3 },
  { id: "feet", name: "Feet", col: 0, span: 2, row: 4 },
];

// The items the whelp starts with (REQ-61). The sword goes in the bag. The bow is equipped in both hands.
export const START_BAG_ITEM_IDS: readonly string[] = ["sword"];
export const START_EQUIPPED_ITEM_IDS: readonly string[] = ["bow"];
