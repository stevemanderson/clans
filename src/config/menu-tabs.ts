// Pause menu tabs (PRD 10, REQ-28). The list order is the tab order, and so the bumper order: LB goes to the previous entry, RB to the next.
// To add a page, add one entry here and one page module under src/entities (see MenuPage.ts). The menu code does not change.
// This file imports the page modules, so it loads Phaser. Only the menu reads it; the pure rules stay in src/state.
import Phaser from "phaser";
import { AimPage } from "../entities/AimPage";
import { BestiaryPage } from "../entities/BestiaryPage";
import { ControlsPage } from "../entities/ControlsPage";
import { InventoryPage } from "../entities/InventoryPage";
import { MenuContext, MenuPage } from "../entities/MenuPage";
import { SkillsPage } from "../entities/SkillsPage";
import { StatsPage } from "../entities/StatsPage";

export interface MenuTab {
  // The label shown on the tab.
  label: string;
  // Builds the page this tab shows.
  create: (scene: Phaser.Scene, context: MenuContext) => MenuPage;
}

export const MENU_TABS: readonly MenuTab[] = [
  { label: "Inventory", create: (scene, context) => new InventoryPage(scene, context) },
  { label: "Stats", create: (scene, context) => new StatsPage(scene, context) },
  { label: "Skills", create: (scene, context) => new SkillsPage(scene, context) },
  { label: "Bestiary", create: (scene, context) => new BestiaryPage(scene, context) },
  { label: "Controls", create: (scene, context) => new ControlsPage(scene, context) },
  { label: "Aim", create: (scene, context) => new AimPage(scene, context) },
];
