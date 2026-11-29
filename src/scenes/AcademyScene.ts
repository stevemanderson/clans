import Phaser from "phaser";
import { CREATURE_SIZE, CREATURE_SPAWN_COL, CREATURE_SPAWN_ROW, CREATURE_CONTACT_DAMAGE } from "../config/creature";
import { ACADEMY_GATE_COL, ACADEMY_GATE_ROW, MAP_BORDER_PX, MAP_COLS, MAP_HEIGHT_PX, MAP_ROWS, MAP_WIDTH_PX, TILE_SIZE } from "../config/map";
import { TRAINING_GROUND_OBSTACLES } from "../config/training-ground";
import { WHELP_SIZE, WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "../config/whelp";
import { Creature, creatureSpawnPixels } from "../entities/Creature";
import { Hud } from "../entities/Hud";
import { Obstacles } from "../entities/Obstacles";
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
  validateCreatureSpawn,
} from "../state/creature";
import {
  AttackState,
  createAttackState,
  frameOutcome,
  isInAttackRange,
  nearestOpenTile,
  stepAttack,
} from "../state/combat";
import { boxHitsBlockedTile, createBlockedTiles, openTileCentres, validateObstacles } from "../state/obstacles";
import { stripHeight } from "../state/hud";
import { restoreFullHp, takeDamage } from "../state/whelpStats";
import { Blocked, mapBounds, Vec2 } from "../state/movement";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;

// Academy map: a flat ground grid inside a visible boundary, with obstacles from the training ground definition (PRD 05).
// The whelp moves from its spawn point, driven by named input actions (PRD 03). The bottom status strip shows the whelp's HP, level and XP (PRD 04).
// One wild creature roams the map, engages the whelp in range and hits it on contact (PRD 06).
// The attack button swings at the creature in range; a defeated whelp respawns at the gate (PRD 07).
export class AcademyScene extends Phaser.Scene {
  whelp!: Whelp;
  creature!: Creature;
  private creatureState!: CreatureState;
  private creatureEnv!: CreatureEnv;
  private attackState: AttackState = createAttackState();
  private gridSize!: { cols: number; rows: number };
  private blockedTiles!: ReadonlySet<string>;
  private pickTarget!: () => Vec2;
  obstacles!: Obstacles;
  actions!: InputActions;
  hud!: Hud;
  private hudCamera!: Phaser.Cameras.Scene2D.Camera;
  private whelpBlocked!: Blocked;

  constructor() {
    super("AcademyScene");
  }

  create(): void {
    // Checked before anything is placed, so a bad layout fails at startup (PRD 05 edge cases).
    const spawn = { col: WHELP_SPAWN_COL, row: WHELP_SPAWN_ROW };
    const grid = { cols: MAP_COLS, rows: MAP_ROWS };
    validateObstacles(TRAINING_GROUND_OBSTACLES, grid, spawn);
    const blockedTiles = createBlockedTiles(TRAINING_GROUND_OBSTACLES);
    this.whelpBlocked = (center: Vec2) => boxHitsBlockedTile(center, WHELP_SIZE / 2, TILE_SIZE, blockedTiles);
    this.gridSize = grid;
    this.blockedTiles = blockedTiles;

    // The creature's spawn must be open and not the whelp's tile (PRD 06 edge cases). Its roam targets are open tile centres.
    validateCreatureSpawn({ col: CREATURE_SPAWN_COL, row: CREATURE_SPAWN_ROW }, grid, spawn, blockedTiles);
    const roamTiles = openTileCentres(blockedTiles, grid, TILE_SIZE);
    const pickTarget = (): Vec2 => roamTiles[Math.floor(Math.random() * roamTiles.length)];
    this.pickTarget = pickTarget;

    const map = this.drawMap();
    this.obstacles = new Obstacles(this, TRAINING_GROUND_OBSTACLES);
    this.whelp = new Whelp(this);
    this.creatureState = createCreatureState(creatureSpawnPixels(), pickTarget);
    this.creature = new Creature(this, this.creatureState);
    this.creature.show(this.creatureState);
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
    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, "hud");
    this.cameras.main.ignore(this.hud.objects);
    // Rule: any new map-space object must be added to this ignore list, or the HUD camera draws a copy on the strip.
    this.hudCamera.ignore([map, ...this.obstacles.objects, this.whelp.sprite, ...this.creature.objects]);

    this.layout(this.scale.width, this.scale.height);
    this.hud.update(this.whelp.stats);

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      this.layout(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
  }

  update(_time: number, delta: number): void {
    this.actions.update();
    const dtSec = delta / 1000;
    this.whelp.move(this.actions.move, dtSec, this.whelpBlocked);

    // The whelp swings first, so the creature's HP is down before the outcome is decided. A defeated creature is not targeted.
    const inReach = !this.creatureState.defeated && isInAttackRange(this.whelp.position, this.creatureState.position);
    const swing = stepAttack(this.attackState, dtSec, this.actions.isDown("attack"), inReach);
    this.attackState = swing.attack;
    if (swing.swung) {
      playSwingArc(this, this.whelp.position, this.creatureState.position, this.hudCamera);
    }
    if (swing.damage > 0) {
      damageCreature(this.creatureState, swing.damage);
      this.creature.flash();
    }

    // A creature still alive at the start of the frame gets its turn, even if the swing just took it to 0 HP.
    // That way, if it also lands its last hit on the whelp, the tie rule in frameOutcome applies (PRD 07 edge cases).
    if (!this.creatureState.defeated) {
      const step = stepCreature(this.creatureState, this.whelp.position, dtSec, this.creatureEnv);
      this.creatureState = step.state;
      if (step.hit) {
        takeDamage(this.whelp.stats, CREATURE_CONTACT_DAMAGE);
      }
    }

    const outcome = frameOutcome(this.whelp.stats.hp, this.creatureState.hp);
    if (outcome === "whelp-defeated") {
      this.respawnWhelpAndResetCreature();
    } else if (outcome === "creature-defeated") {
      this.creatureState.defeated = true;
    }
    this.creature.show(this.creatureState);

    this.hud.update(this.whelp.stats);
  }

  // Whelp defeated (REQ-22): the whelp returns to the gate at full HP, and the creature returns to its spawn at full HP and roams again.
  private respawnWhelpAndResetCreature(): void {
    const tile = nearestOpenTile({ col: ACADEMY_GATE_COL, row: ACADEMY_GATE_ROW }, this.gridSize, this.blockedTiles);
    this.whelp.respawnAt({ x: tile.col * TILE_SIZE + TILE_SIZE / 2, y: tile.row * TILE_SIZE + TILE_SIZE / 2 });
    restoreFullHp(this.whelp.stats);

    this.creatureState = createCreatureState(creatureSpawnPixels(), this.pickTarget);
    this.attackState = createAttackState();
  }

  // Sizes the map area above the strip, then the strip itself, for the current screen size.
  private layout(width: number, height: number): void {
    const strip = stripHeight(height);
    this.fitCamera(width, height - strip);
    this.hudCamera.setViewport(0, 0, width, height);
    this.hud.layout(width, height);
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
