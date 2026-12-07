# Inventory preview, slice 1: the inventory page

Date: 2026-12-06. PRD: `docs/prds/completed/inventory-preview.md` (REQ-PREVIEW-1 to 7 and 9 to 11). REQ-PREVIEW-8, the whelp in the world, is the second slice and waits for animated whelp sheets.

## What was built
- **One gear function.** `state/gear.ts` `gearLayers(equipped)` turns the worn items into layers in `GEAR_LAYER_ORDER` (`config/equipment.ts`, bottom first: feet, legs, chest, off-hand, weapon, head). A two-hand item is one layer, at its highest slot. The inventory preview, the try-on and the world sprite must all call it.
- **Try-on is `wornWith(equipped, item)`**: a copy of the worn set with the item in place of what holds its slots (a one-hand item takes a two-hand one off both hands). The inventory page uses it for the bag item under the cursor, and the real set is never touched. The mouse moves the cursor through `hover()` on the page, so keys and mouse both try an item on. When the mouse leaves every cell the preview goes back to what is worn (`pointerAway`) until a key or the mouse is on an item again. `frame()` redraws the page when the level changes under the open menu.
- **Overlay data on items.** `ItemDef.overlay` is by slot: `{ drawings?: by stage id, hides?: part tags }`, and `ItemDef.color` is the placeholder colour. A layer with no loaded drawing at the stage is a placeholder shape (`placeholderRects`), so equipping always changes the picture. Gear drawings are listed in `GEAR_DRAWINGS` (`config/whelp-art.ts`, empty until the art exists) and read from the frame store under `gearStem(id, stage)`; no loader for gear sheets exists yet.
- **Hidden parts.** A whelp `DrawingDef` may list `parts` (tag to a box in canvas pixels). `whelpRects(..., hidden)` clears those boxes, and `hiddenTags(layers)` unions what the layers hide, so two hiders hide a tag once and removing one leaves it hidden. No drawing has parts yet.
- **Startup check.** `validateOverlays(ITEMS)` runs beside `validateItems` in `AcademyScene`: an overlay for a slot the item cannot fill, an unknown stage, an unknown gear drawing, an unknown hidden tag, or a slot missing from the layer order is an error that names the item. The sheet-size part of REQ-PREVIEW-7 waits for gear sheets (slice 2).
- **Paper-doll layout.** `state/paperDoll.ts` `dollLayout` is pure: the bag, then a four-column block with head above the preview, the hands either side of it, and chest, legs and feet below it (slot `col`/`span`/`row` in `EQUIPMENT_SLOTS`, `PREVIEW_PLACE` for the preview). `InventoryPage` uses it, and the menu shrinks the text until it fits as before.
- `MenuContext` gained `sex` and `outline` (the opener's join colour), set in `AcademyScene.openMenu`.

## Decisions and traps
- Cursor points for the slots sit a few columns past the bag (`SLOT_BLOCK_COL = BAG_COLS + 2.5`), or up from the weapon slot lands on the bag cell above it and not the head slot. `tests/equipment.test.ts` mirrors the formula.
- Down from the head goes to the chest, past the hands.
- `tests/gear.test.ts` fits the layout at 1280x720, 800x450 and 390x844 with the menu's own shrink loop.

## Left for the second slice
The whelp in the world (REQ-PREVIEW-8), gear sheets with a loader and size check (REQ-PREVIEW-3, 7), and real gear art with hideable parts.
