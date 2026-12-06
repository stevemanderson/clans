# PRD: Inventory preview

Status: in progress. Slice 1 (the inventory page) built 2026-12-06; slice 2 (REQ-PREVIEW-8, the world sprite) is future, after the art pipeline. 2026-12-05

### Problem
The inventory page shows what a whelp has equipped as six labelled boxes. Nothing shows the whelp itself, so a player cannot see what their whelp looks like in the gear, or how a piece changes its look.

### Goal
The inventory page shows the whelp, in its clan's colours, at its stage and sex, wearing everything it has equipped, with the slots arranged around it. Pointing at an item in the bag shows how it would look. The whelp in the world wears the same gear. Equipping or removing an item changes the picture at once.

### Users & Roles
- **Players:** see their whelp's look, in the menu and in the world, and try an item on before they equip it.
- **Designer (Steve):** draws each piece of gear once per stage and attaches it to an item in config, with no code change.

### Product Fit
Gives equipment a visible result, beside the stat result it has today ([Inventory and equipment](completed/academy-poc-16-inventory-equipment.md), [Armour resistances](completed/status-effects-03-armour-resistances.md)). It builds on the whelp drawings by stage and sex ([Growth stages](completed/growth-stages.md)) and the lobby's whelp preview, and it follows the pixel-art rule in `references/documents/stack.md`: each stage is on its own canvas, so each piece of gear is drawn per stage. It is future work: it waits for the [Art previewer](completed/art-previewer.md), where the gear art is checked, and for real art to exist.

**Build it in two slices, each in its own box or branch.** First the inventory page (REQ-PREVIEW-1 to 7 and 9 to 11), which needs only a still drawing per stage. Then the world sprite (REQ-PREVIEW-8), which needs the whelp's animated sheets and a gear sheet for each, so it comes after the art pipeline is wired into the game.

### User Journeys Affected
Opening the pause menu's Inventory tab, and equipping or removing an item from it.

```mermaid
flowchart LR
    A[Open Inventory tab] --> B[Preview shows the whelp and its worn gear]
    B --> C[Point at a bag item]
    C --> D[Preview shows it worn, not equipped]
    B --> E[Equip or remove an item]
    E --> F[Preview and the whelp in the world redraw]
```

### Scope
In scope: the preview on the inventory page with the slots arranged around it, gear drawn over the whelp by slot, trying an item on by pointing at it, parts of the whelp that gear hides, the same gear on the whelp in the world, the overlay data on items, and placeholder overlays so it works before the art exists.
Out of scope: a preview on other pages, real gear art, and any change to the stats, slots or the rules for equipping.

### Requirements
- **REQ-PREVIEW-1:** The inventory page shows a framed preview of the opener's whelp, drawn by the same code and colours as the lobby's whelp preview (`drawWhelpPreview`): the clan's colours, the sex, the stage its level gives, and the join colour as its outline.
- **REQ-PREVIEW-2:** Each equipped item is drawn over the whelp, one layer per slot (head, weapon, off-hand, chest, legs, feet), in a fixed order set in config. An empty slot draws nothing. A two-handed item, which fills both hands, is drawn once.
- **REQ-PREVIEW-3:** An item names its overlay drawing in config (`overlay`), with one drawing per stage. The drawings are on the same canvas as the whelp's drawing for that stage, so they line up, and they are scaled with it.
- **REQ-PREVIEW-4:** An equipped item with no overlay for the whelp's stage is drawn as a placeholder: a simple shape for its slot, in a colour from the item's definition. It is never skipped without a sign, so equipping always changes the picture. An item that is not worn (in the bag) is not drawn.
- **REQ-PREVIEW-5:** The preview redraws on the frame an item is equipped or removed, and when the stage changes, without reopening the menu.
- **REQ-PREVIEW-6:** The equipment slots are arranged around the preview like a paper doll: head above it, weapon and off-hand either side of it at hand height, and chest, legs and feet stacked below it. The slots' layout fields in `config/equipment.ts` give these places, and adding a slot is still one entry. The page still fits 1280 by 720 and smaller screens, and the preview, the slots and the bag never overlap. The cursor moves among the slots by position, as it does now.
- **REQ-PREVIEW-7:** Overlay data is checked at startup, like the rest of the item table: an overlay naming a drawing that does not exist, or an item with overlays for a slot it cannot fill, or an overlay hiding a tag no drawing has, is an error that names the item. An overlay sheet whose frame size, tags or frame count differ from the whelp's sheet for its stage is an error too (REQ-PREVIEW-8).
- **REQ-PREVIEW-8:** The whelp in the world wears the same gear. Each equipped item's overlay for the whelp's stage is drawn over the whelp in the world, in the same layer order, and moves and animates with it. An item's world overlay is an animated sheet with the same frame size, tags and frame count as the whelp's sheet for that stage, so the two stay in step. This slice waits for the whelp to be drawn from animated sheets.
- **REQ-PREVIEW-9:** Pointing at an item in the bag, with the cursor or the mouse (the hover input from [Chest detail panel](completed/chest-detail-panel.md)), shows the preview with that item worn in its slot, in place of what is worn there now, without equipping it. The preview goes back to what is really worn when the cursor leaves the item. An item that cannot be equipped changes nothing. The stats shown for the item are unchanged.
- **REQ-PREVIEW-10:** Gear hides parts of the whelp. A whelp drawing marks its hideable parts with a tag (for example a crest or a tail), and an overlay lists the tags it hides. A hidden part is not drawn, in the preview, in the try-on or in the world. Two items that hide the same part hide it once, and removing one of them shows it again if the other does not hide it.
- **REQ-PREVIEW-11:** The preview and the try-on draw from one function that takes the worn items, so the menu, the try-on and the world cannot differ in how gear is layered.

### Edge Cases & Constraints
- A clan, sex or stage with no drawing falls back as the lobby does (the male drawing stands in for a missing female one) and throws nothing.
- Overlays are layered by slot, so two items never fight over a layer. The layer order puts the weapon above the whelp's hands and the helmet above its head.
- A part hidden by gear stays hidden in every view. A big item, such as a pike, may extend past the whelp's canvas. The preview's frame is large enough for it, or the item is cropped to the frame, not drawn outside.
- Nothing is saved: overlays come from config by item id, so the save format does not change.
- Same-screen play: each opener sees their own whelp.
- Performance: the preview is a few rectangles or one small texture, redrawn only on a change.

### Acceptance Criteria Per Requirement
- REQ-PREVIEW-1: the preview of a clan, sex and level equals the lobby's preview for the same inputs.
- REQ-PREVIEW-2: a pure test of the layer function gives the worn items in the fixed order, nothing for an empty slot, and one layer for a two-handed item.
- REQ-PREVIEW-3: an overlay's size equals its stage's whelp canvas, checked by the Art previewer's size check for each overlay sheet.
- REQ-PREVIEW-4: with no overlay art, equipping each starting item changes the picture, and an item in the bag does not.
- REQ-PREVIEW-5: a manual check equips and removes an item from the submenu and sees the change at once.
- REQ-PREVIEW-6: a layout test fits the preview, the six slots and the bag at 1280 by 720, 800 by 450 and 390 by 844 with no overlap, and shows the head slot above the preview, the hands either side and the other three below.
- REQ-PREVIEW-7: a bad overlay id, a wrong-slot overlay, an unknown hidden tag and a mismatched overlay sheet each fail the startup check with the item's name.
- REQ-PREVIEW-8: with the example gear sheet, the whelp in the world shows it, and it stays in step through every animation of the stage.
- REQ-PREVIEW-9: a pure test of the worn-items function with a try-on item gives the item in place of the worn one, and gives the real set again without it. A manual check points at a bag item with keys and with the mouse.
- REQ-PREVIEW-10: a pure test shows a hidden tag leaves out the matching part, two hiders hide it once, and removing one leaves it hidden while the other is worn.
- REQ-PREVIEW-11: a test shows the preview, the try-on and the world all take their layers from the one function.

### Open Questions
- Decided with the designer: the world whelp wears gear, pointing at a bag item tries it on, the slots are arranged around the whelp, and gear hides the parts it covers.
- Which parts of the whelp are hideable, and which items hide them, is for the art: the tags exist so the drawings can say.
- A two-handed item in the world and in the preview: is it drawn once across both hands? Assumed yes (REQ-PREVIEW-2).

### Where to start
- `src/entities/InventoryPage.ts`: the layout of the bag and the slots (`slotRects`, line 122, and the `SLOT_BLOCK_COL` cursor points). The preview is another rectangle in `measure()` and `place()`.
- `src/entities/WhelpPreview.ts`: `drawWhelpPreview(g, x, y, side, look)` is the function to draw from. It needs the gear layers added to it, or a sibling that draws them. `src/state/whelpArt.ts` (`drawingFor`, `drawSizeFor`, `partRects`) and `src/config/whelp-art.ts` (`DRAWINGS`, `STAGE_DRAW_SIZE_PX`) for the drawing data.
- `src/entities/Whelp.ts` and `src/entities/Creature.ts` for the world sprite (REQ-PREVIEW-8), once the whelp is drawn from sheets.
- `src/entities/MenuPage.ts`: `MenuContext` has the opener's clan, stats and inventory, but not the whelp's sex or join colour, which the preview needs. Add them, and have `src/scenes/AcademyScene.ts:420` and where the menu opens swap them in.
- `src/config/items.ts:50` (`ItemDef`) for the new `overlay` field and its startup check beside `validateItems` in `src/state/inventory.ts:208`. `src/config/equipment.ts` (`EQUIPMENT_SLOTS`) for the slots and the layer order.
- `src/entities/ChestPage.ts` (`hover`) and `src/state/menu.ts` (`MenuPresses.hover`) from the Chest detail panel: the model for pointing at a bag item (REQ-PREVIEW-9).
- `tests/whelp-art.test.ts` and `tests/inventory.test.ts` for the style of checks.
