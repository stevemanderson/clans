# Academy POC 16: inventory and equipment — 2026-11-29
**What was built:** The pause menu's Inventory tab is a status screen. The left side is a 6 by 6 bag, where every item takes one cell and stackable items share a cell up to 100. The right side shows the whelp's five equipment slots: head, the hands row (weapon and off-hand), chest, legs and feet. Confirm or click on a bag item opens a submenu beside it with that item type's options. Equip moves the item into its slot, and whatever it displaces goes back to the cell the new item left. A two-handed bow fills both hands. The whelp starts with the bow equipped and the sword in the bag. The Stats tab's Weapon row is gone, and the whelp attacks with its equipped weapon. A loot drop that finds a full bag stays on the map for its owner to walk onto.

**Key decisions:**
- Items and types are config. `src/config/items.ts` holds item types (slots, stack limit, submenu options) and items (type, optional `weaponId`). Adding an item is one entry, and adding a type is one entry. `src/config/equipment.ts` holds the slot list and the starting loadout. Each slot's layout (column, span, row) sits beside its id, and only the layout reads those fields.
- A two-handed item occupies both of its type's slots, and displacement clears an item from every slot it holds. This makes the hands row generic: a two-hander is any type whose `slots` lists two slots.
- The weapon is the item in the `weapon` slot, read through `equippedWeapon`. `WhelpStats` no longer has a `weapon` field, so the stats and the equipment cannot disagree.
- The inventory is per whelp, next to the stats, as PRD 09's inventory was. The menu shows the opener's bag and equipment. Map drops belong to the whelp that earned them, and only that whelp can pick them up.
- Cancel is routed through the page. A page returns true when it used the cancel (a submenu closing), and only an unused cancel closes the pause menu. Pages that have nothing to close return false. This is the PRD 09/10 change the PRD flagged.
- The grid cursor uses one pure rule, `nearestInDirection` in `src/state/menu.ts`. Bag cells and slots are points on one logical grid, and the nearest point ahead wins, with off-line points penalised. Arrows, stick and D-pad share it, so no per-page index maths is needed.
- The submenu draws on its own graphics and text, above the grid. It was first drawn in the grid's layer, and the cell labels showed through it.
- `validateItems` runs at startup and throws on an unknown slot, type, or weapon id; a stacking equipable type; a duplicate id; a start item that cannot be equipped; and two start items in one slot. The weapon table no longer has a start id, because the start loadout now lives in config.
- Weapon ids became `sword` (melee) and `bow` (ranged). The claw and spit are removed, and their tests now use the new ids.

**Patterns introduced:**
- `ItemTypeDef` and `ItemDef` in `src/config/items.ts`: an item's behaviour comes from its type, not from its own fields.
- `Inventory` in `src/state/inventory.ts`: `bag` is a fixed-length array of cells, and `equipped` is a map from slot id to item.
- `MenuPage.cancel(): boolean` and the optional `click?(x, y): boolean`: pages report whether they used input, so the menu knows when to close and when to redraw.
- `GroundLoot` (`src/entities/GroundLoot.ts`) is a map-space entity that is added to the HUD camera's ignore list, like projectiles.

**Files changed:**
- `src/config/items.ts`, `src/config/equipment.ts` (new): bag size, item types, items, slots, starting loadout. `src/config/weapons.ts`: sword and bow replace claw and spit. `src/config/loot.ts`: `LOOT_ITEM` comes from the item table.
- `src/state/inventory.ts`: rewritten as a cell grid with equip, displacement, starting inventory and validation. `src/state/menu.ts`: `nearestInDirection`. `src/state/weapons.ts`: no start id, no cycle. `src/state/whelpStats.ts`: `weapon` removed.
- `src/entities/InventoryPage.ts`: rewritten as the status screen with the grid, slots, cursor, submenu and clicks. `src/entities/PauseMenu.ts`: left and right, clicks forwarded to the page, close on unused cancel. `src/entities/MenuPage.ts`: the page contract. `src/entities/StatsPage.ts`, `src/entities/BestiaryPage.ts`: contract updates; the Weapon row is removed. `src/entities/Whelp.ts`: starts with the starting inventory. `src/entities/GroundLoot.ts` (new).
- `src/scenes/AcademyScene.ts`: validation, swing from the equipped weapon, drop on a full bag, pickup each frame, cancel closes the menu.
- `tests/equipment.test.ts` (new); `tests/inventory.test.ts`, `tests/weapons.test.ts` rewritten; `tests/aim.test.ts`, `tests/combat.test.ts`, `tests/projectile.test.ts`, `tests/stats.test.ts` renamed to the new ids. `package.json` runs the new suite.

**Verified:**
- `npm test`: all suites pass, including the equip, swap and two-hand rules, the starting loadout, the item and slot startup checks, the cursor rule, and the stack and full-bag rules.
- `npm run typecheck` and `npm run build` pass.
- Code review (`/code-review medium --fix`): fixed, `validateItems` now rejects a weapon-slot item with no `weaponId` at startup. Left open: see below.

**Open and not verified:**
- Nothing in the status screen has been seen in a browser. Layout, the submenu's position over the slots, and cell text at phone width are checked only by the build.
- Equip on a bag that cannot hold every displaced item throws. The current items cannot trigger it, because only one item is ever displaced. A future off-hand item with a two-hander and a full bag would. The fix is a product choice: refuse the equip, or drop the extra item on the map.
- A long equipped item name can overflow its slot box, because slot widths come from the slot names. No current name is long enough.
- The loot pickup, the pause freeze of the drop, and the menu's cancel on every page run in Phaser and are not reached by `npm test`.
- Feel is untested: the sword and bow numbers are the old claw and spit numbers, and the bow reach is still 96 px.

**Links:** PRD `docs/prds/completed/academy-poc-16-inventory-equipment.md`; previous entry `2026-11-29-academy-poc-14-melee-and-ranged-weapons.md`; stack reference `references/documents/stack.md`.
