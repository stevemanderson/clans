# Academy POC 17: weapon stats and range — 2026-11-29
**What was built:** Each weapon adds an Attack bonus and a Range to the whelp. The sword is Attack 5 and Range 2, the bow Attack 3 and Range 10, and a new two-handed pike is Attack 4 and Range 6. The whelp's Attack total is its base Attack plus the equipped weapon's bonus, and that total is the damage of every hit and projectile. Its Range total is the weapon's Range, and it sets how far a melee swing or a projectile reaches. The Stats tab shows both totals with the gear part in brackets, such as `Attack 5 (+3)`, and the bag submenu lists an item's Attack and Range above Equip.

**Key decisions:**
- Range is in tiles, not pixels. The PRD's distances (8 tiles, 5 tiles) are tiles, and `rangePx` in `src/state/weapons.ts` converts with `TILE_SIZE`. This moved the sword's reach from 24 px to 32 px and the bow's from 96 px to 160 px.
- The gear bonus sits on the weapon entry, not the item entry, because the PRD names the sword, bow and pike as "the three weapon entries". The bonus rule is generic, so armour can use the same fields later. `damageModifier` and `reachPx` are gone.
- Totals are derived, not stored. `whelpTotals` in `src/state/totals.ts` computes Attack and Range from the base stats and the equipped weapon each time it is read. Nothing on `WhelpStats` can drift from the equipment, which is the same choice PRD 16 made for the weapon.
- Range has no points. `WHELP_BASE_RANGE` (0) is a config constant, not a `WhelpStatKey`, so the spend path cannot reach it. The Stats tab's Range row comes after the spendable rows, and confirm on it does nothing.
- The pause menu freezes the weapon's gear part. The Stats tab reads `gearAtOpen`, a snapshot taken when the menu opens, so equipping on the Inventory tab does not change the Stats numbers until the menu closes (PRD 17 REQ-72). Base Attack stays live, so a spent point shows at once. The attack itself still reads the live totals, which is correct, because the equipment change is applied when the menu closes.
- A projectile ends on the frame its reach runs out, even when float rounding leaves a sliver of reach. The bow's 160 px reach is exactly 60 frames at 160 px/s, and without the tolerance the projectile ran one frame long.
- The bag submenu's gear lines are drawn above the options and take no cursor mark, so option click targets are offset by the number of gear lines.

**Patterns introduced:**
- `whelpTotals(stats, inv)` and `itemGearLines(item)` in `src/state/totals.ts`: totals are a pure function of base stats and equipment, with no Phaser import.
- `MenuContext.gearAtOpen`: a page reads a value captured when the menu opens, when the live value could change mid-menu.
- `rangePx(rangeTiles)` in `src/state/weapons.ts`: the one place a Range becomes pixels.
- `validateWeapons` now requires a Range above zero and a finite Attack bonus, and fails at startup on either.

**Files changed:**
- `src/config/weapons.ts`: `attackBonus` and `range` on each weapon; the pike added; cooldowns set to one placeholder (0.5 s) for all three.
- `src/config/items.ts`: the pike item, type `two-hand-weapon`.
- `src/config/stats.ts`: `WHELP_BASE_RANGE`.
- `src/state/totals.ts` (new): `whelpTotals`, `itemGearLines`.
- `src/state/weapons.ts`: validation for Range and Attack bonus; `rangePx`; `weaponDamage` removed.
- `src/state/projectile.ts`: `createProjectile` takes the reach and the Attack total as arguments; the reach-epsilon check.
- `src/scenes/AcademyScene.ts`: swing and projectile read `whelpTotals`; `gearAtOpen` set in `openMenu`.
- `src/entities/StatsPage.ts`: Attack and Range rows with gear brackets; the Range row takes no points.
- `src/entities/MenuPage.ts`: `gearAtOpen` on the menu context.
- `src/entities/InventoryPage.ts`: gear lines in the submenu; option rects offset by them.
- `tests/totals.test.ts` (new); `tests/weapons.test.ts` rewritten; `tests/projectile.test.ts`, `tests/combat.test.ts`, `tests/stats.test.ts`, `tests/aim.test.ts` moved to Range and the Attack total. `package.json` runs the new suite.

**Verified:**
- `npm test`: all 17 suites pass, including the starting totals (Attack 5 (+3), Range 10 (+10)), equipping the sword and pike, the Attack point (6 (+3)), and the submenu gear lines.
- `npx tsc --noEmit` and `npm run build` pass.
- Code review (`/code-review medium --fix`): fixed a REQ-72 defect where the Stats tab changed while the menu was open, through the `gearAtOpen` snapshot. Fixed three comment and header problems.

**Open and not verified:**
- Nothing has been seen in a browser beyond the game running. The Stats layout, the Range row's cursor and the submenu's gear lines at phone width are not checked visually.
- The REQ-72 menu freeze is not covered by `npm test`. It is pure menu behaviour inside Phaser, so only a manual check of the menu-open snapshot tests it.
- Feel is untested. The sword's Range of 2 tiles (32 px) is short next to the old 24 px claw arc, and the 0.5 s cooldown on the bow is a change from the old 0.8 s. These are placeholders until playtesting.
- `validateWeapons` rejects a missing Range and a missing Attack bonus, but a Range as a non-integer tile value is allowed. Nothing in the PRD asks for integers, so this is left open.

**Links:** PRD `docs/prds/completed/academy-poc-17-weapon-stats.md`; previous entry `2026-11-29-academy-poc-16-inventory-equipment.md`; the weapon table `src/config/weapons.ts`.
