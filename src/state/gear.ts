// Gear on the whelp (Inventory preview). One pure function turns the worn items into layers (REQ-PREVIEW-2, REQ-PREVIEW-11), so the inventory
// preview, the try-on and the whelp in the world all layer gear the same way. No Phaser import.
import { EQUIPMENT_SLOTS, GEAR_LAYER_ORDER } from "../config/equipment";
import { ITEM_TYPES, ITEMS, ItemDef, ItemOverlay, ItemTypeDef } from "../config/items";
import { DRAWINGS, DrawingDef, GEAR_DRAWINGS, GEAR_SHEET_DIR, GearDrawingDef, STAGE_DRAW_SIZE_PX, WHELP_DIRECTIONS, WhelpDirection } from "../config/whelp-art";
import { STAGES, StageDef } from "../config/stages";
import { itemTypeOf } from "./inventory";
import { storedFrame } from "./whelp-sheets";
import { frameRects, Rect } from "./whelp-recolour";

export type Worn = Readonly<Record<string, ItemDef | null>>;

// One drawn piece of gear: the item, the slot layer it is drawn in, and its overlay for that slot (null when it has none).
export interface GearLayer {
  slot: string;
  item: ItemDef;
  overlay: ItemOverlay | null;
}

export const DEFAULT_GEAR_COLOR = 0x9a9aa8;

// The worn items as they would be with `item` put on in place of what holds its slots, without changing anything (REQ-PREVIEW-9). A two-hand item
// displaces what is in either hand, and a one-hand item displaces a two-hand one from both hands. An item that cannot be worn, or null, changes nothing.
export function wornWith(equipped: Worn, item: ItemDef | null): Worn {
  if (!item) {
    return equipped;
  }
  const slots = itemTypeOf(item).slots;
  if (slots.length === 0) {
    return equipped;
  }
  const out: Record<string, ItemDef | null> = { ...equipped };
  const gone = new Set(slots.map((s) => equipped[s]?.id).filter((id): id is string => id !== undefined));
  for (const slot of Object.keys(out)) {
    if (out[slot] && gone.has(out[slot]!.id)) {
      out[slot] = null;
    }
  }
  for (const slot of slots) {
    out[slot] = item;
  }
  return out;
}

// The layers to draw, bottom first, in `order` (config/equipment.ts). An empty slot gives none, and an item that fills several slots is one layer,
// at the highest of them in the order (REQ-PREVIEW-2). An item's overlay is the one for the layer's slot, or else for any slot it fills.
export function gearLayers(equipped: Worn, order: readonly string[] = GEAR_LAYER_ORDER): GearLayer[] {
  const seen = new Set<string>();
  const layers: GearLayer[] = [];
  for (let i = order.length - 1; i >= 0; i--) {
    const item = equipped[order[i]];
    if (!item || seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    const own = item.overlay?.[order[i]] ?? itemTypeOf(item).slots.map((s) => item.overlay?.[s]).find((o) => o !== undefined);
    layers.push({ slot: order[i], item, overlay: own ?? null });
  }
  return layers.reverse();
}

// The part tags the layers hide, each once (REQ-PREVIEW-10). Taking one hider off leaves a tag hidden while another still hides it.
export function hiddenTags(layers: readonly GearLayer[]): Set<string> {
  return new Set(layers.flatMap((l) => l.overlay?.hides ?? []));
}

// A simple shape for a slot, in rectangles of a `drawn`-pixel box, for gear with no drawing at its stage (REQ-PREVIEW-4). `big` is a two-hand item.
export function placeholderRects(slot: string, drawn: number, color: number, big = false): Rect[] {
  const u = drawn / 16;
  const boxes: Record<string, [number, number, number, number]> = {
    head: [4, 1, 8, 3],
    chest: [4, 6, 8, 4],
    legs: [5, 10, 6, 3],
    feet: [4, 13, 8, 2],
    weapon: big ? [1, 2, 2, 13] : [1, 5, 2, 9],
    offHand: big ? [1, 2, 2, 13] : [12, 6, 3, 5],
  };
  const b = boxes[slot] ?? [6, 6, 4, 4];
  const [x, y, w, h] = b.map((n) => Math.round(n * u));
  return [{ x, y, w: Math.max(1, w), h: Math.max(1, h), color }];
}

// The stem of both files of a gear sheet: one drawing, stage and direction.
export function gearSheetStem(drawingId: string, stageId: string, direction: WhelpDirection): string {
  return `${drawingId}-${stageId}-walk-${direction}`;
}

// The key a gear sheet's frames are stored under in the frame store, apart from the whelp's and monsters' sheets.
export function gearStoreKey(drawingId: string, stageId: string, direction: WhelpDirection): string {
  return `gear:${gearSheetStem(drawingId, stageId, direction)}`;
}

export interface GearSheet {
  drawingId: string;
  stageId: string;
  direction: WhelpDirection;
  stem: string;
  // The stage's canvas side.
  size: number;
}

// Every gear sheet the game needs: each gear drawing, for each stage it lists, in each direction.
export function requiredGearSheets(gear: readonly GearDrawingDef[] = GEAR_DRAWINGS): GearSheet[] {
  return gear.flatMap((g) =>
    g.stages.flatMap((stageId) =>
      WHELP_DIRECTIONS.map((direction) => ({ drawingId: g.id, stageId, direction, stem: gearSheetStem(g.id, stageId, direction), size: STAGE_DRAW_SIZE_PX[stageId] })),
    ),
  );
}

interface SheetJson {
  frames?: { frame?: { w?: number; h?: number } }[];
  meta?: { frameTags?: { name?: string; from?: number; to?: number }[] };
}

// What is wrong with a gear sheet's exported JSON beside the whelp's sheet for the same stage and direction, or "" if it matches: the same frame
// count, frame size and tags, so the two stay in step (REQ-PREVIEW-7, REQ-PREVIEW-8). The message names the items that use the drawing.
export function gearSheetProblem(sheet: GearSheet, gearJson: unknown, whelpJson: unknown, items: readonly ItemDef[] = ITEMS): string {
  const users = items.filter((i) => Object.values(i.overlay ?? {}).some((o) => o.drawings?.[sheet.stageId] === sheet.drawingId)).map((i) => i.name);
  const who = `${users.length ? `Item ${users.join(", ")}: ` : ""}${GEAR_SHEET_DIR}/${sheet.stem}.json`;
  const mine = gearJson as SheetJson | null;
  const theirs = whelpJson as SheetJson | null;
  const frames = mine?.frames;
  if (!Array.isArray(frames)) {
    return `${who} is not an Aseprite JSON export in array form (no frames list).`;
  }
  const count = theirs?.frames?.length ?? 0;
  if (frames.length !== count) {
    return `${who} has ${frames.length} frames; the whelp's sheet has ${count}.`;
  }
  const wrong = frames.find((f) => f.frame?.w !== sheet.size || f.frame?.h !== sheet.size);
  if (wrong) {
    return `${who} has a ${wrong.frame?.w}x${wrong.frame?.h} frame; this stage's canvas is ${sheet.size}x${sheet.size}.`;
  }
  const tags = (j: SheetJson | null): string => (j?.meta?.frameTags ?? []).map((t) => `${t.name} ${t.from}-${t.to}`).join(", ");
  if (tags(mine) !== tags(theirs)) {
    return `${who} has the tags [${tags(mine)}]; the whelp's sheet has [${tags(theirs)}].`;
  }
  return "";
}

// A layer's frame of gear art at a stage, direction and walk step, or undefined when it has no loaded drawing there.
function gearFrame(layer: GearLayer, stageId: string, direction: WhelpDirection, frameNo: number) {
  const id = layer.overlay?.drawings?.[stageId];
  return id ? storedFrame(gearStoreKey(id, stageId, direction), frameNo) : undefined;
}

function placeholderFor(layer: GearLayer, drawn: number): Rect[] {
  const big = itemTypeOf(layer.item).slots.length > 1;
  return placeholderRects(layer.slot, drawn, layer.item.color ?? DEFAULT_GEAR_COLOR, big);
}

// The rectangles of the layers over a whelp drawn `drawn` pixels square at a stage, bottom layer first, in its standing pose facing down. A layer with a
// loaded drawing at the stage is that drawing, scaled with the whelp; any other is a placeholder shape in the item's colour (REQ-PREVIEW-3, 4).
export function gearRects(layers: readonly GearLayer[], stageId: string, drawn: number): Rect[] {
  return layers.flatMap((layer) => {
    const frame = gearFrame(layer, stageId, "down", 0);
    return frame ? frameRects(frame.rgba, frame.size, drawn) : placeholderFor(layer, drawn);
  });
}

// Clears the drawing's hidden parts from a frame's RGBA bytes (REQ-PREVIEW-10). A box past the canvas edge is cut to it, so it never wraps onto the next row.
export function hideParts(pixels: Uint8ClampedArray, size: number, drawing: DrawingDef, direction: WhelpDirection, hidden: ReadonlySet<string>): void {
  for (const [tag, boxes] of Object.entries(drawing.parts ?? {})) {
    const box = hidden.has(tag) ? boxes[direction] : undefined;
    if (!box) {
      continue;
    }
    for (let y = Math.max(0, box.y); y < Math.min(size, box.y + box.h); y++) {
      for (let x = Math.max(0, box.x); x < Math.min(size, box.x + box.w); x++) {
        pixels[(y * size + x) * 4 + 3] = 0;
      }
    }
  }
}

// Dresses one frame of the whelp in the world, in place (REQ-PREVIEW-8): hidden parts are cleared, then each layer with a drawing is drawn over it in
// order, from the same direction and walk step of its sheet. A layer with no drawing shows nothing here: placeholder shapes are for the inventory page
// only. `pixels` is the whelp's recoloured frame, `size` square.
export function dressFrame(
  pixels: Uint8ClampedArray,
  size: number,
  drawing: DrawingDef,
  stageId: string,
  direction: WhelpDirection,
  frameNo: number,
  layers: readonly GearLayer[],
): void {
  hideParts(pixels, size, drawing, direction, hiddenTags(layers));
  for (const layer of layers) {
    const frame = gearFrame(layer, stageId, direction, frameNo);
    if (!frame) {
      continue;
    }
    for (let i = 0; i < frame.rgba.length; i += 4) {
      if (frame.rgba[i + 3] >= 128) {
        // Opaque, as the preview draws it, so the map never shows through the whelp under a faint gear pixel.
        pixels.set([frame.rgba[i], frame.rgba[i + 1], frame.rgba[i + 2], 255], i);
      }
    }
  }
}

// What tells one set of layers from another, for the world sprite's texture key. Empty with nothing worn.
export function gearKey(layers: readonly GearLayer[]): string {
  return layers.map((l) => `${l.slot}=${l.item.id}`).join(",");
}

// Checks the items' overlays at startup (REQ-PREVIEW-7): each is for a slot the item fills, names stages and gear drawings that exist, and hides
// only tags some whelp drawing has. Each error names the item.
export function validateOverlays(
  items: readonly ItemDef[],
  types: readonly ItemTypeDef[] = ITEM_TYPES,
  stages: readonly StageDef[] = STAGES,
  gear: readonly GearDrawingDef[] = GEAR_DRAWINGS,
  drawings: readonly DrawingDef[] = DRAWINGS,
  slots: readonly { id: string }[] = EQUIPMENT_SLOTS,
  order: readonly string[] = GEAR_LAYER_ORDER,
): void {
  for (const slot of slots) {
    if (!order.includes(slot.id)) {
      throw new Error(`The slot "${slot.id}" is not in GEAR_LAYER_ORDER in config/equipment.ts, so its gear would not be drawn.`);
    }
  }
  const tags = new Set(drawings.flatMap((d) => Object.keys(d.parts ?? {})));
  for (const item of items) {
    const fills = types.find((t) => t.id === item.type)?.slots ?? [];
    for (const [slot, overlay] of Object.entries(item.overlay ?? {})) {
      if (!fills.includes(slot)) {
        throw new Error(`Item ${item.name} has an overlay for the slot "${slot}", which it cannot fill. Fix config/items.ts.`);
      }
      for (const [stage, id] of Object.entries(overlay.drawings ?? {})) {
        if (!stages.some((s) => s.id === stage)) {
          throw new Error(`Item ${item.name} has an overlay for the stage "${stage}", which does not exist. Fix config/items.ts.`);
        }
        const drawing = gear.find((g) => g.id === id);
        if (!drawing) {
          throw new Error(`Item ${item.name} names the gear drawing "${id}", which is not in GEAR_DRAWINGS in config/whelp-art.ts.`);
        }
        if (!drawing.stages.includes(stage)) {
          throw new Error(`Item ${item.name} uses the gear drawing "${id}" at the stage "${stage}", which it does not list. Fix GEAR_DRAWINGS in config/whelp-art.ts.`);
        }
      }
      for (const tag of overlay.hides ?? []) {
        if (!tags.has(tag)) {
          throw new Error(`Item ${item.name} hides the part "${tag}", which no whelp drawing has. Fix config/items.ts or config/whelp-art.ts.`);
        }
      }
    }
  }
}
