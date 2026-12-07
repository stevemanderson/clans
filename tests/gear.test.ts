// Inventory preview: the gear layers, the try-on, hidden parts, placeholders, the startup check on overlays, and the paper-doll layout (REQ-PREVIEW-2,
// 4, 6, 7, 9, 10, 11). Pure state only, so no Phaser is loaded.
import { DOLL_COLS, EQUIPMENT_SLOTS, GEAR_LAYER_ORDER } from "../src/config/equipment";
import { ITEMS, ItemDef, itemDef } from "../src/config/items";
import { DRAWINGS } from "../src/config/whelp-art";
import { createInventory, createStartingInventory } from "../src/state/inventory";
import { gearLayers, gearRects, hiddenTags, placeholderRects, validateOverlays, wornWith } from "../src/state/gear";
import { dollLayout } from "../src/state/paperDoll";
import { BAG_COLS, BAG_ROWS } from "../src/config/items";
import { menuPanel, PAUSE_SHAPE } from "../src/state/menuPanel";
import { drawWhelpPreview, whelpRects } from "../src/entities/WhelpPreview";
import { loadShippedSheets } from "./whelp-sheets-fixture";
import { CLANS } from "../src/config/clans";
import { setWhelpFrames } from "../src/state/whelp-sheets";
import { gearStoreKey } from "../src/state/gear";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}
const slots = (layers: { slot: string }[]): string => layers.map((l) => l.slot).join(",");

const sword = itemDef("sword");
const bow = itemDef("bow");
const cap = itemDef("leather-cap");
const vest = itemDef("leather-vest");
const boots = itemDef("leather-boots");
const shield = itemDef("wooden-shield");

// REQ-PREVIEW-2: the fixed order, nothing for an empty slot, one layer for a two-handed item.
{
  const inv = createInventory();
  check("REQ-PREVIEW-2 nothing worn gives no layers", gearLayers(inv.equipped).length === 0);
  inv.equipped.head = cap;
  inv.equipped.feet = boots;
  inv.equipped.chest = vest;
  inv.equipped.weapon = sword;
  inv.equipped.offHand = shield;
  check("REQ-PREVIEW-2 layers come in the config order", slots(gearLayers(inv.equipped)) === "feet,chest,offHand,weapon,head", slots(gearLayers(inv.equipped)));
  const two = createStartingInventory();
  check("REQ-PREVIEW-2 a two-handed item is drawn once", gearLayers(two.equipped).length === 1 && gearLayers(two.equipped)[0].item.id === "bow");
  check("REQ-PREVIEW-2 every slot is in the layer order", EQUIPMENT_SLOTS.every((s) => GEAR_LAYER_ORDER.includes(s.id)));
}

// REQ-PREVIEW-9: a try-on item takes the place of what is worn, and the real set is untouched.
{
  const inv = createStartingInventory();
  const before = JSON.stringify(inv.equipped);
  const tried = wornWith(inv.equipped, sword);
  check("REQ-PREVIEW-9 a one-hand item displaces a two-hand one from both hands", tried.weapon === sword && tried.offHand === null);
  check("REQ-PREVIEW-9 the real set is unchanged", JSON.stringify(inv.equipped) === before && gearLayers(inv.equipped)[0].item.id === "bow");
  check("REQ-PREVIEW-9 without a try-on item the real set stands", wornWith(inv.equipped, null) === inv.equipped);
  check("REQ-PREVIEW-9 an item that cannot be worn changes nothing", wornWith(inv.equipped, itemDef("whelp-scale")) === inv.equipped);
  const bowOverShield = wornWith({ ...createInventory().equipped, offHand: shield }, bow);
  check("REQ-PREVIEW-9 a two-hand item displaces the shield", bowOverShield.weapon === bow && bowOverShield.offHand === bow);
}

// REQ-PREVIEW-10: hidden tags.
{
  const hat: ItemDef = { ...cap, overlay: { head: { hides: ["crest"] } } };
  const hood: ItemDef = { ...vest, overlay: { chest: { hides: ["crest", "tail"] } } };
  const both = gearLayers({ head: hat, chest: hood });
  const tags = hiddenTags(both);
  check("REQ-PREVIEW-10 a hidden tag is listed, and once for two hiders", tags.size === 2 && tags.has("crest") && tags.has("tail"));
  const without = hiddenTags(gearLayers({ head: null, chest: hood }));
  check("REQ-PREVIEW-10 removing one hider keeps the tag hidden while the other is worn", without.has("crest"));
  check("REQ-PREVIEW-10 with no hider the part shows again", hiddenTags(gearLayers({ head: null, chest: null })).size === 0);
}

// REQ-PREVIEW-4: no overlay art still gives a visible placeholder in the item's colour; a bag item gives nothing.
{
  const inv = createInventory();
  for (const item of ITEMS.filter((i) => ["sword", "leather-cap", "leather-vest", "leather-leggings", "leather-boots", "wooden-shield"].includes(i.id))) {
    const worn = wornWith(inv.equipped, item);
    const rects = gearRects(gearLayers(worn), "welp", 32);
    check(`REQ-PREVIEW-4 ${item.id} changes the picture`, rects.length > 0 && rects.every((r) => r.color === item.color && r.w > 0 && r.h > 0));
  }
  check("REQ-PREVIEW-4 an item in the bag is not drawn", gearRects(gearLayers(createInventory().equipped), "welp", 32).length === 0);
  const r = placeholderRects("head", 32, 1)[0];
  check("REQ-PREVIEW-4 a placeholder stays inside its canvas", r.x >= 0 && r.y >= 0 && r.x + r.w <= 32 && r.y + r.h <= 32);
}

// REQ-PREVIEW-1, REQ-PREVIEW-10 with the shipped sheets: the whelp with no gear is the lobby's drawing, and a hidden part drops out of it.
{
  loadShippedSheets();
  const clan = CLANS[0];
  const plain = whelpRects(clan.id, "male", "welp", 32, 0xff00ff);
  check("REQ-PREVIEW-1 no hidden tags draws the lobby's rectangles", JSON.stringify(plain) === JSON.stringify(whelpRects(clan.id, "male", "welp", 32, 0xff00ff, new Set())));
  const drawing = DRAWINGS.find((d) => d.id === "welp")!;
  drawing.parts = { crest: { down: { x: 0, y: 0, w: 32, h: 16 } } };
  const hidden = whelpRects(clan.id, "male", "welp", 32, 0xff00ff, new Set(["crest"]));
  const top = (rs: { y: number }[]): number => rs.filter((r) => r.y < 16).length;
  check("REQ-PREVIEW-10 a hidden part is not drawn", top(plain) > 0 && top(hidden) === 0 && hidden.length < plain.length);
  check("REQ-PREVIEW-10 an unhidden tag draws it", JSON.stringify(whelpRects(clan.id, "male", "welp", 32, 0xff00ff, new Set(["tail"]))) === JSON.stringify(plain));
  check("REQ-PREVIEW-7 a tag some drawing has is accepted", errorOf(() => validateOverlays([{ ...cap, overlay: { head: { hides: ["crest"] } } }])) === "");
  delete drawing.parts;
}

// REQ-PREVIEW-1: with no gear the inventory's preview draws exactly what the lobby's call does (the same function, no gear argument).
{
  const run = (gear?: never[]): string[] => {
    const calls: string[] = [];
    const g = { fillStyle: (c: number) => (calls.push(`c${c}`), g), fillRect: (x: number, y: number, w: number, h: number) => (calls.push(`${x},${y},${w},${h}`), g) };
    drawWhelpPreview(g as never, 3, 4, 48, { clanId: CLANS[1].id, sex: "female", level: 5, outline: 0x123456 }, gear);
    return calls;
  };
  const lobby = run();
  check("REQ-PREVIEW-1 no worn gear draws the lobby's preview", lobby.length > 4 && JSON.stringify(lobby) === JSON.stringify(run([])));
}

// REQ-PREVIEW-3: a loaded gear drawing is scaled with the whelp, and a stage with none falls back to the placeholder.
{
  const size = 4;
  const rgba = new Uint8ClampedArray(size * size * 4).fill(255);
  setWhelpFrames(gearStoreKey("testcap", "welp", "down"), [{ size, rgba }]);
  const hat: ItemDef = { ...cap, overlay: { head: { drawings: { welp: "testcap" } } } };
  const layers = gearLayers({ head: hat });
  const drawn = gearRects(layers, "welp", 8);
  check("REQ-PREVIEW-3 a loaded drawing is drawn scaled to the whelp", drawn.length > 0 && drawn.every((r) => r.x + r.w <= 8 && r.y + r.h <= 8 && r.color === 0xffffff));
  check("REQ-PREVIEW-3 a stage with no drawing is a placeholder", gearRects(layers, "fledgling", 48).every((r) => r.color === hat.color));
}

// REQ-PREVIEW-11: the preview, the try-on and the world take layers from gearLayers; the preview draws exactly what it returns.
{
  const calls: string[] = [];
  const g = { fillStyle: () => g, fillRect: (_x: number, _y: number, w: number, h: number) => (calls.push(`${w}x${h}`), g) };
  const layers = gearLayers({ head: cap });
  drawWhelpPreview(g as never, 0, 0, 64, { clanId: CLANS[0].id, sex: "male", level: 1, outline: 0xff00ff }, layers);
  const plain: string[] = [];
  const g2 = { fillStyle: () => g2, fillRect: (_x: number, _y: number, w: number, h: number) => (plain.push(`${w}x${h}`), g2) };
  drawWhelpPreview(g2 as never, 0, 0, 64, { clanId: CLANS[0].id, sex: "male", level: 1, outline: 0xff00ff }, []);
  check("REQ-PREVIEW-11 the preview draws the layers over the whelp", calls.length === plain.length + gearRects(layers, "welp", 1).length && calls.length > plain.length);
}

// REQ-PREVIEW-7: bad overlays fail the startup check, naming the item.
{
  check("REQ-PREVIEW-7 the shipped items pass", errorOf(() => validateOverlays(ITEMS)) === "");
  const named = (e: string): boolean => e.includes("Leather cap");
  const bad = (overlay: ItemDef["overlay"]): string => errorOf(() => validateOverlays([{ ...cap, overlay }]));
  check("REQ-PREVIEW-7 an unknown drawing id", named(bad({ head: { drawings: { welp: "nope" } } })), bad({ head: { drawings: { welp: "nope" } } }));
  check("REQ-PREVIEW-7 an overlay for a slot the item cannot fill", named(bad({ feet: {} })));
  check("REQ-PREVIEW-7 an unknown hidden tag", named(bad({ head: { hides: ["nope"] } })));
  const unlisted = errorOf(() => validateOverlays([{ ...cap, overlay: { head: { drawings: { integrum: "helm" } } } }], undefined, undefined, [{ id: "helm", stages: ["welp"] }]));
  check("REQ-PREVIEW-7 a stage the drawing does not list", named(unlisted) && unlisted.includes("does not list"), unlisted);
  check("REQ-PREVIEW-7 an unknown stage", named(bad({ head: { drawings: { elder: "x" } } })));
  check("REQ-PREVIEW-7 a slot missing from the layer order", errorOf(() => validateOverlays([], undefined, undefined, undefined, undefined, [{ id: "tail" }])) !== "");
}

// REQ-PREVIEW-6: the preview, the six slots and the bag fit and do not overlap, with head above, hands either side, and three below.
{
  const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const [w, h] of [[1280, 720], [800, 450], [390, 844]]) {
    const shape = menuPanel(w, h, PAUSE_SHAPE);
    // The menu shrinks the text a pixel at a time until the page fits its width, down to a floor of 8 px (PauseMenu).
    let fontPx = shape.fontPx;
    let lay = dollLayout(shape.inner.width, fontPx, BAG_COLS, BAG_ROWS, EQUIPMENT_SLOTS);
    while (lay.width > shape.inner.width && fontPx > 8) {
      lay = dollLayout(shape.inner.width, --fontPx, BAG_COLS, BAG_ROWS, EQUIPMENT_SLOTS);
    }
    const bag = { x: 0, y: 0, width: lay.bagWidth, height: BAG_ROWS * lay.rowH };
    const boxes = [bag, lay.preview, ...lay.slots];
    let clash = "";
    boxes.forEach((a, i) => boxes.forEach((b, j) => (j > i && overlaps(a, b) ? (clash = `${i}/${j}`) : 0)));
    check(`REQ-PREVIEW-6 no overlap at ${w}x${h}`, clash === "", clash);
    if (w >= 800) {
      const direct = dollLayout(shape.inner.width, shape.fontPx, BAG_COLS, BAG_ROWS, EQUIPMENT_SLOTS);
      check(`REQ-PREVIEW-6 fits at the menu's own text size at ${w}x${h}`, direct.width <= shape.inner.width, `${direct.width} of ${shape.inner.width}`);
    }
    check(`REQ-PREVIEW-6 fits the page width at ${w}x${h}`, lay.width <= shape.inner.width, `${lay.width} of ${shape.inner.width}`);
    const at = (id: string) => lay.slots[EQUIPMENT_SLOTS.findIndex((s) => s.id === id)];
    const p = lay.preview;
    check(`REQ-PREVIEW-6 arrangement at ${w}x${h}`,
      at("head").y + at("head").height <= p.y &&
        at("weapon").x + at("weapon").width <= p.x && at("offHand").x >= p.x + p.width &&
        at("weapon").y >= p.y && at("weapon").y < p.y + p.height &&
        ["chest", "legs", "feet"].every((id) => at(id).y >= p.y + p.height));
  }
  check("REQ-PREVIEW-6 the layout uses four columns", DOLL_COLS === 4);
}

process.exit(failures === 0 ? 0 : 1);
