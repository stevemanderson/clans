import Phaser from "phaser";
import { ATTACK_RANGE_PX } from "../config/combat";
import { CREATURE_SIZE, CREATURE_SPAWNS } from "../config/creature";
import { ACADEMY_GATE_COL, ACADEMY_GATE_ROW, MAP_BORDER_PX, MAP_COLS, MAP_HEIGHT_PX, MAP_ROWS, MAP_WIDTH_PX, TILE_SIZE } from "../config/map";
import { TRAINING_GROUND_OBSTACLES } from "../config/training-ground";
import { WHELP_SIZE, WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "../config/whelp";
import { XP_PER_DEFEAT } from "../config/xp";
import { LOOT_ITEM, LOOT_PER_DEFEAT } from "../config/loot";
import { Creature, creatureSpawnPixels } from "../entities/Creature";
import { Hud } from "../entities/Hud";
import { Obstacles } from "../entities/Obstacles";
import { PauseMenu } from "../entities/PauseMenu";
import { playSwingArc } from "../entities/SwingArc";
import { Whelp } from "../entities/Whelp";
import { InputActions } from "../input/InputActions";
import {
  createCreatureState,
  CreatureEnv,
  CreatureState,
  creatureHitsObstacle,
  damageCreature,
  stepCreature,
  validateCreatureSpawns,
} from "../state/creature";
import { AimState, createAimState, nearestInAim, stepAim } from "../state/aim";
import { AttackState, createAttackState, frameOutcome, nearestOpenTile, stepAttack } from "../state/combat";
import { boxHitsBlockedTile, createBlockedTiles, openTileCentres, validateObstacles } from "../state/obstacles";
import { findEnemyType, validateEnemyTypes } from "../state/enemy-types";
import { stripHeight } from "../state/hud";
import { addItem, createInventory, Inventory } from "../state/inventory";
import { nextMenuOpen } from "../state/menu";
import { grantXp, validateXpTable } from "../state/xp";
import { contactDamageTaken, restoreFullHp, takeDamage, validateStatTable } from "../state/whelpStats";
import { Blocked, mapBounds, Vec2 } from "../state/movement";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;

// Academy map: a flat ground grid inside a visible boundary, with obstacles from the training ground definition (PRD 05).
// The whelp moves from its spawn point, driven by named input actions (PRD 03). The bottom status strip shows the whelp's HP, level and XP (PRD 04).
// One wild creature roams the map, engages the whelp in range and hits it on contact (PRD 06).
// The attack swings along the aim (mouse or right stick, PRD 13) and hits the nearest creature in reach and inside the aim cone.
// A defeated whelp respawns at the gate (PRD 07).
// Each creature the whelp defeats grants XP, and the whelp levels up at the thresholds in config/xp.ts (PRD 08).
// Each defeat also drops the loot item into the inventory. The menu action opens a pause menu that lists it and freezes play (PRD 09).
// The pause menu is a row of tabs, one page each, switched by mouse click, LB/RB or Q/R (PRD 10).
// Each level reached grants a stat point, spent on the Stats tab. Attack sets the damage of each swing, and Defence reduces contact damage (PRD 11).
// Each creature takes its stats from its enemy type in config/enemy-types.ts, and the Bestiary tab lists those types (PRD 12).
export class AcademyScene extends Phaser.Scene {
  whelp!: Whelp;
  creatures!: Creature[];
  private creatureStates!: CreatureState[];
  private creatureEnv!: CreatureEnv;
  private attackState: AttackState = createAttackState();
  private aim: AimState = createAimState();
  private gridSize!: { cols: number; rows: number };
  private blockedTiles!: ReadonlySet<string>;
  private pickTarget!: () => Vec2;
  obstacles!: Obstacles;
  actions!: InputActions;
  hud!: Hud;
  private hudCamera!: Phaser.Cameras.Scene2D.Camera;
  private whelpBlocked!: Blocked;
  private inventory: Inventory = createInventory();
  private menu!: PauseMenu;
  private menuOpen = false;
  private menuWasDown = false;

  constructor() {
    super("AcademyScene");
  }

  create(): void {
    // Checked before anything is placed, so a bad layout fails at startup (PRD 05 edge cases).
    validateXpTable();
    validateStatTable();
    validateEnemyTypes();
    const spawn = { col: WHELP_SPAWN_COL, row: WHELP_SPAWN_ROW };
    const grid = { cols: MAP_COLS, rows: MAP_ROWS };
    validateObstacles(TRAINING_GROUND_OBSTACLES, grid, spawn);
    const blockedTiles = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
    this.whelpBlocked = (center: Vec2) => boxHitsBlockedTile(center, WHELP_SIZE / 2, TILE_SIZE, blockedTiles);
    this.gridSize = grid;
    this.blockedTiles = blockedTiles;

    // Each creature's spawn must be open, not the whelp's tile and not shared (PRD 06 edge cases). Roam targets are open tile centres.
    validateCreatureSpawns(CREATURE_SPAWNS, grid, spawn, blockedTiles);
    const roamTiles = openTileCentres(blockedTiles, grid, TILE_SIZE);
    const pickTarget = (): Vec2 => roamTiles[Math.floor(Math.random() * roamTiles.length)];
    this.pickTarget = pickTarget;

    const map = this.drawMap();
    this.obstacles = new Obstacles(this, TRAINING_GROUND_OBSTACLES);
    this.whelp = new Whelp(this);
    this.creatureStates = this.freshCreatureStates();
    this.creatures = this.creatureStates.map((state) => new Creature(this, state));
    this.creatures.forEach((creature, i) => creature.show(this.creatureStates[i]));
    this.creatureEnv = {
      bounds: mapBounds(CREATURE_SIZE / 2),
      isBlocked: (center: Vec2) => creatureHitsObstacle(center, blockedTiles),
      blockedTiles,
      pickTarget,
    };
    this.actions = new InputActions(this);

    // Two cameras. The main camera shows the map above the strip, so the strip never covers the whelp (REQ-14).
    // The HUD camera draws the strip at zoom 1, so it stays fixed to the screen. Each camera ignores the other's objects.
    this.hud = new Hud(this);
    this.menu = new PauseMenu(this, { inventory: this.inventory, stats: this.whelp.stats });
    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, "hud");
    this.cameras.main.ignore([...this.hud.objects, ...this.menu.objects]);
    // Rule: any new map-space object must be added to this ignore list, or the HUD camera draws a copy on the strip.
    this.hudCamera.ignore([map, ...this.obstacles.objects, this.whelp.sprite, ...this.creatures.flatMap((c) => c.objects)]);

    this.layout(this.scale.width, this.scale.height);
    this.hud.update(this.whelp.stats);

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      this.layout(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.actions.destroy();
    });
  }

  update(_time: number, delta: number): void {
    this.actions.update();

    // The menu action toggles the pause menu on its press. While the menu is open, nothing below runs: the whelp does not move,
    // the attack is ignored, and every creature holds still, until the menu closes (PRD 09, REQ-27).
    // While it is open, the menu gets this frame's presses instead, so the tabs and the current page take them (PRD 10).
    const menuDown = this.actions.isDown("menu");
    const wasOpen = this.menuOpen;
    this.menuOpen = nextMenuOpen(this.menuOpen, menuDown, this.menuWasDown);
    this.menuWasDown = menuDown;
    if (this.menuOpen) {
      if (!wasOpen) {
        this.menu.openMenu();
      }
      this.menu.frame({
        tabPrev: this.actions.justPressed("tabPrev"),
        tabNext: this.actions.justPressed("tabNext"),
        up: this.actions.justPressed("up"),
        down: this.actions.justPressed("down"),
        confirm: this.actions.justPressed("confirm"),
        cancel: this.actions.justPressed("cancel"),
      });
      return;
    }
    if (wasOpen) {
      this.menu.closeMenu();
    }

    const dtSec = delta / 1000;
    this.whelp.move(this.actions.move, dtSec, this.whelpBlocked);

    // The aim follows the stick or the mouse, or holds (PRD 13). The whelp swings first, so the creature's HP is down before
    // the outcome is decided. The swing goes to the nearest living creature that is in reach and inside the aim cone (REQ-42).
    // A swing with no such creature is a miss.
    this.aim = stepAim(this.aim, this.actions.aimFromStick(), this.actions.aimFromMouse(this.whelp.position), this.actions.move);
    const target = nearestInAim(this.whelp.position, this.aim.dir, this.creatureStates);
    const swing = stepAttack(this.attackState, dtSec, this.actions.isDown("attack"), target >= 0, this.whelp.stats.attack);
    this.attackState = swing.attack;
    if (swing.swung) {
      const reachEnd = { x: this.whelp.position.x + this.aim.dir.x * ATTACK_RANGE_PX, y: this.whelp.position.y + this.aim.dir.y * ATTACK_RANGE_PX };
      playSwingArc(this, this.whelp.position, reachEnd, this.hudCamera);
    }
    if (swing.damage > 0) {
      damageCreature(this.creatureStates[target], swing.damage);
      this.creatures[target].flash();
    }

    // Each creature still alive at the start of the frame gets its turn, even if the swing just took it to 0 HP.
    // That way, if it also lands its last hit on the whelp, the tie rule in frameOutcome applies (PRD 07 edge cases).
    this.creatureStates = this.creatureStates.map((c) => {
      if (c.defeated) {
        return c;
      }
      const step = stepCreature(c, this.whelp.position, dtSec, this.creatureEnv);
      if (step.hit) {
        takeDamage(this.whelp.stats, contactDamageTaken(c.type.contactDamage, this.whelp.stats.defence));
      }
      return step.state;
    });

    if (this.whelp.stats.hp <= 0) {
      this.respawnWhelpAndResetCreatures();
    } else {
      this.creatureStates.forEach((c) => {
        // Granted once, on the frame the creature is defeated. The outcome stays "creature-defeated" on later frames,
        // so the defeated check keeps the reward from being paid again (REQ-23). The loot drop is paid in the same place (PRD 09, REQ-26).
        if (!c.defeated && frameOutcome(this.whelp.stats.hp, c.hp) === "creature-defeated") {
          c.defeated = true;
          grantXp(this.whelp.stats, XP_PER_DEFEAT);
          addItem(this.inventory, LOOT_ITEM, LOOT_PER_DEFEAT);
        }
      });
    }
    this.creatures.forEach((creature, i) => creature.show(this.creatureStates[i]));

    this.hud.update(this.whelp.stats);
  }

  // Every creature at its spawn, at full HP, roaming.
  private freshCreatureStates(): CreatureState[] {
    return CREATURE_SPAWNS.map((spawn) => createCreatureState(creatureSpawnPixels(spawn), findEnemyType(spawn.type), this.pickTarget));
  }

  // Whelp defeated (REQ-22): the whelp returns to the gate at full HP, and every creature returns to its spawn at full HP and roams again.
  private respawnWhelpAndResetCreatures(): void {
    const tile = nearestOpenTile({ col: ACADEMY_GATE_COL, row: ACADEMY_GATE_ROW }, this.gridSize, this.blockedTiles);
    this.whelp.respawnAt({ x: tile.col * TILE_SIZE + TILE_SIZE / 2, y: tile.row * TILE_SIZE + TILE_SIZE / 2 });
    restoreFullHp(this.whelp.stats);

    this.creatureStates = this.freshCreatureStates();
    this.attackState = createAttackState();
  }

  // Sizes the map area above the strip, then the strip itself, for the current screen size.
  private layout(width: number, height: number): void {
    const strip = stripHeight(height);
    this.fitCamera(width, height - strip);
    this.hudCamera.setViewport(0, 0, width, height);
    this.hud.layout(width, height);
    this.menu.layout(width, height);
  }

  private drawMap(): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();

    g.fillStyle(GROUND_COLOR, 1);
    g.fillRect(0, 0, MAP_WIDTH_PX, MAP_HEIGHT_PX);

    // Grid lines are 1px filled rects on whole-pixel positions so they stay sharp.
    g.fillStyle(GRID_COLOR, 1);
    for (let col = 1; col < MAP_COLS; col++) {
      g.fillRect(col * TILE_SIZE, 0, 1, MAP_HEIGHT_PX);
    }
    for (let row = 1; row < MAP_ROWS; row++) {
      g.fillRect(0, row * TILE_SIZE, MAP_WIDTH_PX, 1);
    }

    g.fillStyle(BOUNDARY_COLOR, 1);
    g.fillRect(0, 0, MAP_WIDTH_PX, MAP_BORDER_PX);
    g.fillRect(0, MAP_HEIGHT_PX - MAP_BORDER_PX, MAP_WIDTH_PX, MAP_BORDER_PX);
    g.fillRect(0, 0, MAP_BORDER_PX, MAP_HEIGHT_PX);
    g.fillRect(MAP_WIDTH_PX - MAP_BORDER_PX, 0, MAP_BORDER_PX, MAP_HEIGHT_PX);
    return g;
  }

  // Whole-number zoom when the map fits at 1x or more keeps pixels crisp.
  // Below 1x the map is scaled down to fit the screen (may soften slightly).
  // The map camera covers the given area only (the screen above the strip).
  private fitCamera(width: number, height: number): void {
    const cam = this.cameras.main;
    const fit = Math.min(width / MAP_WIDTH_PX, Math.max(1, height) / MAP_HEIGHT_PX);
    const zoom = fit >= 1 ? Math.floor(fit) : fit;

    cam.setViewport(0, 0, width, height);
    cam.setZoom(zoom);
    cam.centerOn(MAP_WIDTH_PX / 2, MAP_HEIGHT_PX / 2);
  }
}
