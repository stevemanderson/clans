# PRD: Academy POC 10 — Menu tabs

Status: completed. 2026-11-29

### Problem
The pause menu shows one page, the inventory. There is no way to hold a second page, and no way to move between pages. The stats (PRD 11) and bestiary (PRD 12) each need a page of their own.

### Goal
The pause menu has a row of tabs across its top, one per page. The player switches tabs by clicking one with the mouse, or by pressing the left or right bumper on a controller. Each page is a separate piece that the menu shows, so a new page adds no change to the switching code.

### Users & Roles
- **Player:** opens the menu and moves between its pages with a mouse, keyboard or controller.
- **Developer:** adds a page by adding one entry to the tab list and one page module.

### Product Fit
The menu is the player's only window onto the whelp and the world's rules. Tabs let the menu hold the stats, inventory and bestiary without a separate screen for each.

### User Journeys Affected
Extends "Open inventory" in the POC overview. The pause menu becomes a tabbed menu.

### Scope
**In scope:** a tab row at the top of the pause menu; one tab per page, in a config list; switching by mouse click, by the left and right bumpers, and by Q and R on the keyboard; the inventory moved onto its own tab; up and down to pick a row on the current page; confirm and cancel on the current page.
**Out of scope:** the content of the stats and bestiary pages (PRD 11 and PRD 12); remembering the last tab across openings; tabs that scroll sideways on a small screen (tabs shrink or wrap instead).

### Requirements
- **REQ-28:** The pause menu shows a row of tabs across its top, one tab per page, with the current tab marked. The tab list and its order come from one config table.
- **REQ-29:** The player switches tabs by clicking a tab with the mouse, by pressing the left or right bumper on a controller (LB and RB), or by pressing Q and R on the keyboard. Switching past the last tab wraps to the first, and past the first wraps to the last.
- **REQ-30:** Each page is a separate module with the same small interface: it draws its content, and it takes up, down, confirm and cancel. The menu passes the input to the current page and does nothing else with it. Opening the menu shows the first tab.
- **REQ-31:** The inventory is one of these pages, and keeps its behaviour from PRD 09 (REQ-26, REQ-27), including the "No items yet" text.

### Edge Cases & Constraints
- Tabs fit a phone-width screen. When they do not fit in one row, the labels shrink; the tab row never runs off the screen and never scrolls sideways (PRD 04 and the 16 px gutter).
- A click on a tab counts only while the menu is open. Clicks while the menu is closed follow PRD 13's rule and attack.
- The bumpers and Q and R switch tabs only while the menu is open. During play they do nothing.
- Left and right on the d-pad or stick still move the whelp during play, and do nothing in the menu, so the menu does not take movement keys away from play.
- The tab list order fixes the bumper order: left is the previous tab in the list, right is the next.
- The menu freezes play (PRD 09), as before.

### Acceptance Criteria Per Requirement
- **REQ-28:** Open the menu: a tab row shows across the top with Inventory marked. Stats and Bestiary appear as tabs once PRDs 11 and 12 land.
- **REQ-29:** Click a tab: that page shows. Press RB: the next tab shows. Press LB: the previous tab shows. From the last tab, RB shows the first. Q and R do the same as LB and RB on the keyboard.
- **REQ-30:** With a test page added to the tab list and no other change to the menu code, the tab shows and takes input.
- **REQ-31:** Open the inventory tab with nothing collected: "No items yet" shows. Collect an item: it shows with its count.

### Open Questions
- Should the menu remember the last tab across openings? The draft always opens on the first tab.
- Keyboard keys Q and R are a placeholder. They are set in the input config, like the other bindings.
- The bumper button numbers (LB 4, RB 5) follow the browser's standard gamepad mapping. Pads whose mapping differs need an override in config/input.ts, as the SN30 Pro already has.
