import Phaser from "phaser";
import { CREATURE_SIZE, CREATURE_SPAWNS } from "../config/creature";
import { ACADEMY_GATE_COL, ACADEMY_GATE_ROW, MAP_BORDER_PX, MAP_COLS, MAP_HEIGHT_PX, MAP_ROWS, MAP_WIDTH_PX, TILE_SIZE } from "../config/map";
import { JOIN_MESSAGE_SEC, JOIN_REFUSED_TEXT, KEYBOARD_DEVICE } from "../config/players";
import { TRAINING_GROUND_OBSTACLES } from "../config/training-ground";
import { WHELP_SIZE, WHELP_SPAWN_COL, WHELP_SPAWN_ROW } from "../config/whelp";
import { XP_PER_DEFEAT } from "../config/xp";
import { LOOT_ITEM, LOOT_PER_DEFEAT } from "../config/loot";
import { Creature, creatureSpawnPixels } from "../entities/Creature";
import { HudStrip } from "../entities/Hud";
import { Obstacles } from "../entities/Obstacles";
import { MENU_TEXT_DEPTH, MenuContext } from "../entities/MenuPage";
import { PauseMenu } from "../entities/PauseMenu";
import { Projectile } from "../entities/Projectile";
import { playSwingArc } from "../entities/SwingArc";
import { Whelp } from "../entities/Whelp";
import { DeviceFrame, InputActions } from "../input/InputActions";
import {
  createCreatureState,
  CreatureEnv,
  CreatureState,
  creatureHitsObstacle,
  damageCreature,
  stepCreature,
  validateCreatureSpawns,
} from "../state/creature";
import { AimState, createAimState, mouseAimDir, nearestInAim, stepAim } from "../state/aim";
import { AttackState, createAttackState, stepAttack } from "../state/combat";
import { createProjectile, ProjectileState, stepProjectile } from "../state/projectile";
import { findWeapon, validateWeapons, weaponDamage } from "../state/weapons";
import { WeaponDef } from "../config/weapons";
import { boxHitsBlockedTile, createBlockedTiles, GridSize, openTileCentres, TileCoord, validateObstacles } from "../state/obstacles";
import { findEnemyType, validateEnemyTypes } from "../state/enemy-types";
import { hudSlots, stripHeight } from "../state/hud";
import { easeZoom, sharedCentre, sharedZoom } from "../state/camera";
import { CAMERA_PLAYER_ZOOM } from "../config/camera";
import { addItem, createInventory, Inventory } from "../state/inventory";
import { canJoin, DeviceId, gateSpawnTile, nearestWhelpIndex, tileOf, whelpColor } from "../state/players";
import { grantXp, validateXpTable } from "../state/xp";
import { contactDamageTaken, createWhelpStats, restoreFullHp, takeDamage, validateStatTable } from "../state/whelpStats";
import { Blocked, mapBounds, Vec2 } from "../state/movement";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;
const JOIN_TEXT_DEPTH = MENU_TEXT_DEPTH + 1;

// One joined player: the device that drives a whelp, and that whelp's own attack and aim (same-screen-multiplayer-01, REQ-30).
interface Player {
  device: DeviceId;
  whelp: Whelp;
  attack: AttackState;
  aim: AimState;
}

// One spit projectile in flight, with the whelp that fired it, so a hit gives that whelp the kill credit (PRD 14).
interface LiveProjectile {
  state: ProjectileState;
  shape: Projectile;
  owner: Whelp;
}

// Academy map: a flat ground grid inside a visible boundary, with obstacles from the training ground definition (PRD 05).
// The starting whelp moves from its spawn point, driven by named input actions (PRD 03). Each joined whelp has its own bottom status strip showing its HP, level and XP (PRD 04, PRD 02).
// One wild creature roams the map, engages the nearest whelp in range and hits it on contact (PRD 06).
// The attack swings along the aim (mouse or right stick, PRD 13) and hits the nearest creature in reach and inside the aim cone.
// The whelp's weapon sets what an attack does (PRD 14): the claw swings at close range, and spit fires a projectile along the aim.
// A defeated whelp respawns at the gate (PRD 07).
// Each creature the whelp defeats grants XP, and the whelp levels up at the thresholds in config/xp.ts (PRD 08).
// Each defeat also drops the loot item into the inventory. The menu action opens a pause menu that lists it and freezes play (PRD 09).
// The pause menu is a row of tabs, one page each, switched by mouse click, LB/RB or Q/R (PRD 10).
// Each level reached grants a stat point, spent on the Stats tab. Attack sets the damage of each swing, and Defence reduces contact damage (PRD 11).
// Each creature takes its stats from its enemy type in config/enemy-types.ts, and the Bestiary tab lists those types (PRD 12).
// Same-screen multiplayer (slice 01): the lobby (LobbyScene) joins the devices, and each joined device starts with a whelp. A device that
// joins later, with its confirm input, gets a whelp at the gate, up to four whelps. Each whelp is driven only by its own device (REQ-28 to REQ-30).
// A joystick that is unplugged freezes its whelp until the same joystick comes back (REQ-37). The menu opens from any joined device,
// and the device that opened it drives the tabs (REQ-36).
// The shared camera zooms in close on a lone whelp, and zooms out just far enough to keep every living whelp in view as several spread (same-screen-multiplayer-02, REQ-31).
// Each joined whelp has its own status strip (REQ-34).
export class AcademyScene extends Phaser.Scene {
  // Every whelp on the map, in the order they came in. The first is the starting whelp.
  whelps: Whelp[] = [];
  private players: Player[] = [];
  // The devices that joined in the lobby. Each gets a whelp when the game starts. Set by init, from the lobby.
  private startDevices: DeviceId[] = [KEYBOARD_DEVICE];
  creatures!: Creature[];
  private creatureStates!: CreatureState[];
  private creatureEnv!: CreatureEnv;
  // Which whelp last hit each creature. The whelp that lands the final hit gets its XP (kill credit, PRD 13 interim).
  private hitBy: (Whelp | undefined)[] = [];
  // Spit projectiles in flight. Cleared when a whelp is defeated and respawns (PRD 14).
  private projectiles: LiveProjectile[] = [];
  private gridSize!: GridSize;
  private blockedTiles!: ReadonlySet<string>;
  private pickTarget!: () => Vec2;
  obstacles!: Obstacles;
  actions!: InputActions;
  // One status strip per joined whelp, in join order (REQ-34).
  private hudStrips: HudStrip[] = [];
  private hudCamera!: Phaser.Cameras.Scene2D.Camera;
  // The zoom the camera is at now. It eases toward the zoom the whelps need, so changes are smooth (REQ-31).
  private zoom = 1;
  private whelpBlocked!: Blocked;
  private inventory: Inventory = createInventory();
  private menuContext!: MenuContext;
  private menu!: PauseMenu;
  // The player whose device opened the menu, or null while the menu is closed.
  private menuOwner: Player | null = null;
  private joinText!: Phaser.GameObjects.Text;
  private joinMessageSec = 0;

  constructor() {
    super("AcademyScene");
  }

  // The lobby passes the joined devices. Started without a list, the Academy has the keyboard alone.
  init(data?: { devices?: DeviceId[] }): void {
    this.startDevices = data?.devices?.length ? data.devices : [KEYBOARD_DEVICE];
  }

  create(): void {
    // A scene instance is reused when it restarts, so the per-game state starts empty each time.
    this.whelps = [];
    this.hudStrips = [];
    this.players = [];
    this.menuOwner = null;
    this.hitBy = [];
    this.projectiles = [];
    this.joinMessageSec = 0;

    // Checked before anything is placed, so a bad layout fails at startup (PRD 05 edge cases).
    validateXpTable();
    validateStatTable();
    validateEnemyTypes();
    validateWeapons();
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

    // Two cameras. The main camera shows the map above the strip, so the strip never covers the whelps (REQ-14).
    // The HUD camera draws the strips at zoom 1, so they stay fixed to the screen. Each camera ignores the other's objects.
    this.menuContext = { inventory: this.inventory, stats: createWhelpStats() }; // Swapped for the opener's stats when the menu opens.
    this.menu = new PauseMenu(this, this.menuContext);
    this.joinText = this.add
      .text(0, 0, JOIN_REFUSED_TEXT, { fontFamily: "monospace", color: "#e8edf5", backgroundColor: "#141826", padding: { x: 6, y: 4 } })
      .setDepth(JOIN_TEXT_DEPTH)
      .setVisible(false);
    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, "hud");
    this.cameras.main.ignore([...this.menu.objects, this.joinText]);
    // Rule: any new map-space object must be added to this ignore list, or the HUD camera draws a copy on the strip.
    // Whelp sprites and HUD strips are added as each whelp is made (addWhelp).
    this.hudCamera.ignore([map, ...this.obstacles.objects, ...this.creatures.flatMap((c) => c.objects)]);

    // One whelp per device that joined in the lobby (same-screen-multiplayer-01). Each starts on the open tile nearest the spawn.
    for (const device of this.startDevices) {
      this.players.push(newPlayer(device, this.addWhelp(this.freeTileNear(spawn))));
    }
    this.layout(this.scale.width, this.scale.height);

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
    const dtSec = delta / 1000;
    this.actions.update();
    this.joinMessageSec = Math.max(0, this.joinMessageSec - dtSec);

    // While the menu is open, nothing else runs: no whelp moves, nobody joins, and every creature holds still (PRD 09, REQ-27).
    // The menu gets the opener's presses, so its tabs and page respond only to that device (REQ-36).
    if (this.updateMenu()) {
      this.showJoinText();
      return;
    }

    this.handleJoins();
    this.movePlayers(dtSec);
    this.stepProjectiles(dtSec);
    this.stepCreatures(dtSec);
    this.settleDefeats();
    this.creatures.forEach((creature, i) => creature.show(this.creatureStates[i]));

    this.updateHud();
    this.followWhelps(dtSec);
    this.showJoinText();
  }

  // One menu at a time. A joined device's menu press opens it when it is closed, and that device owns it. Only the owner's menu press
  // closes it, so the other players' menu presses do nothing while it is open. Then this frame's presses go to the owner's device.
  // True while the menu is open.
  private updateMenu(): boolean {
    if (!this.menuOwner) {
      const opener = this.players.find((p) => this.actions.frame(p.device)?.pressed.has("menu"));
      if (opener) {
        this.openMenu(opener);
      }
    } else if (this.actions.frame(this.menuOwner.device)?.pressed.has("menu")) {
      this.closeMenu();
    }
    if (!this.menuOwner) {
      return false;
    }

    // Only the keyboard's mouse can click the tabs, since the mouse belongs to the keyboard device.
    const frame = this.actions.frame(this.menuOwner.device);
    this.menu.setPointerEnabled(this.menuOwner.device === KEYBOARD_DEVICE);
    this.menu.frame({
      tabPrev: frame?.pressed.has("tabPrev") ?? false,
      tabNext: frame?.pressed.has("tabNext") ?? false,
      up: frame?.pressed.has("up") ?? false,
      down: frame?.pressed.has("down") ?? false,
      confirm: frame?.pressed.has("confirm") ?? false,
      cancel: frame?.pressed.has("cancel") ?? false,
    });
    return true;
  }

  private openMenu(owner: Player): void {
    this.menuOwner = owner;
    this.menuContext.stats = owner.whelp.stats;
    this.menu.openMenu();
  }

  private closeMenu(): void {
    this.menuOwner = null;
    this.menu.closeMenu();
  }

  // A device that has not joined joins in the game with its confirm input (REQ-28).
  private handleJoins(): void {
    for (const device of this.actions.devices()) {
      const frame = this.actions.frame(device);
      if (!frame || this.players.some((p) => p.device === device)) {
        continue;
      }
      if (frame.pressed.has("confirm")) {
        this.joinNewWhelp(device);
      }
    }
  }

  // Makes a whelp at the gate for this device, or refuses the join with a message when four whelps are in (REQ-29).
  private joinNewWhelp(device: DeviceId): void {
    if (!canJoin(this.whelps.length)) {
      this.joinMessageSec = JOIN_MESSAGE_SEC;
      return;
    }
    const whelp = this.addWhelp(this.freeTileNear({ col: ACADEMY_GATE_COL, row: ACADEMY_GATE_ROW }));
    this.players.push(newPlayer(device, whelp));
  }

  // Each joined whelp moves, aims and swings from its own device (REQ-30). A device that is not connected leaves its whelp where it is (REQ-37).
  private movePlayers(dtSec: number): void {
    for (const p of this.players) {
      const frame = this.actions.frame(p.device);
      if (!frame) {
        continue;
      }
      p.whelp.move(frame.move, dtSec, this.whelpBlocked);
      const mouseDir = frame.pointer ? mouseAimDir(p.whelp.position, frame.pointer) : null;
      p.aim = stepAim(p.aim, frame.stickAim, mouseDir, frame.move);
      this.swing(p, frame, dtSec);
    }
  }

  // The whelp's weapon decides what an attack does (PRD 14). A melee attack, the claw, hits the nearest living creature that is within
  // its reach and inside the aim cone (REQ-42, REQ-45). A ranged attack, spit, fires one projectile along the aim (REQ-46).
  // The attack is decided first, so a creature's HP is down before the outcome is decided. A melee swing with no creature is a miss.
  private swing(p: Player, frame: DeviceFrame, dtSec: number): void {
    const weapon = findWeapon(p.whelp.stats.weapon);
    const swing = stepAttack(p.attack, dtSec, frame.down.has("attack"), weapon.cooldownSec);
    p.attack = swing.attack;
    if (!swing.swung) {
      return;
    }
    if (weapon.kind === "ranged") {
      this.fireProjectile(p, weapon);
      return;
    }

    const target = nearestInAim(p.whelp.position, p.aim.dir, this.creatureStates, weapon.reachPx);
    const reachEnd = {
      x: p.whelp.position.x + p.aim.dir.x * weapon.reachPx,
      y: p.whelp.position.y + p.aim.dir.y * weapon.reachPx,
    };
    playSwingArc(this, p.whelp.position, reachEnd, weapon.reachPx, this.hudCamera);
    if (target >= 0) {
      const wasAlive = this.creatureStates[target].hp > 0;
      damageCreature(this.creatureStates[target], weaponDamage(p.whelp.stats.attack, weapon));
      this.creatures[target].flash();
      // Kill credit stays with the hit that brought the creature to 0 HP, not a later hit in the same frame.
      if (wasAlive) {
        this.hitBy[target] = p.whelp;
      }
    }
  }

  // Launches one projectile from the whelp along the aim (REQ-46). Its damage is set now, from the Attack stat at the time of the swing.
  private fireProjectile(p: Player, weapon: WeaponDef): void {
    const state = createProjectile(p.whelp.position, p.aim.dir, weapon, weaponDamage(p.whelp.stats.attack, weapon));
    const shape = new Projectile(this);
    shape.show(state);
    // Map-space object: the HUD camera must not draw it on the strip (see create).
    this.hudCamera.ignore(shape.objects);
    this.projectiles.push({ state, shape, owner: p.whelp });
  }

  // Each projectile in flight moves one frame. It is removed on a wall, on the first living creature it touches (that creature takes the
  // hit, and the whelp that fired it gets the credit), at the map edge, or at the end of its reach (REQ-46).
  // Called after the menu gate, so projectiles freeze while the pause menu is open (PRD 09).
  private stepProjectiles(dtSec: number): void {
    const alive: LiveProjectile[] = [];
    for (const live of this.projectiles) {
      const step = stepProjectile(live.state, dtSec, this.blockedTiles, this.creatureStates);
      if (step.hitIndex >= 0) {
        const wasAlive = this.creatureStates[step.hitIndex].hp > 0;
        damageCreature(this.creatureStates[step.hitIndex], live.state.damage);
        this.creatures[step.hitIndex].flash();
        // Kill credit stays with the hit that brought the creature to 0 HP, not a later hit in the same frame.
        if (wasAlive) {
          this.hitBy[step.hitIndex] = live.owner;
        }
      }
      if (step.state) {
        live.state = step.state;
        live.shape.show(step.state);
        alive.push(live);
      } else {
        live.shape.destroy();
      }
    }
    this.projectiles = alive;
  }

  // Removes every projectile in flight, for a respawn (PRD 14: none linger after a respawn).
  private clearProjectiles(): void {
    for (const live of this.projectiles) {
      live.shape.destroy();
    }
    this.projectiles = [];
  }

  // Each creature still alive at the start of the frame gets its turn, even if the swing just took it to 0 HP.
  // It goes for the nearest whelp that is joined (PRD 06, PRD 07 edge cases). With no joined whelp, creatures hold still.
  private stepCreatures(dtSec: number): void {
    const targets = this.players.map((p) => p.whelp);
    if (targets.length === 0) {
      return;
    }
    const positions = targets.map((w) => w.position);
    this.creatureStates = this.creatureStates.map((c) => {
      if (c.defeated) {
        return c;
      }
      const target = targets[nearestWhelpIndex(c.position, positions)];
      const step = stepCreature(c, target.position, dtSec, this.creatureEnv);
      if (step.hit) {
        takeDamage(target.stats, contactDamageTaken(c.type.contactDamage, target.stats.defence));
      }
      return step.state;
    });
  }

  // A whelp at 0 HP respawns at the gate and every creature resets (PRD 07). Until slice 03 this is the single-player rule, applied to the fallen whelp.
  // Otherwise each creature defeated this frame pays its reward once (REQ-23, REQ-26).
  private settleDefeats(): void {
    const downed = this.players.filter((p) => p.whelp.stats.hp <= 0);
    if (downed.length > 0) {
      for (const p of downed) {
        this.respawnWhelp(p.whelp);
        p.attack = createAttackState();
      }
      this.creatureStates = this.freshCreatureStates();
      this.hitBy = [];
      this.clearProjectiles();
      return;
    }

    this.creatureStates.forEach((c, i) => {
      // Granted once, on the frame the creature is defeated. The defeated check keeps the reward from being paid again (REQ-23).
      if (!c.defeated && c.hp <= 0) {
        c.defeated = true;
        const killer = this.hitBy[i];
        if (killer) {
          grantXp(killer.stats, XP_PER_DEFEAT);
        }
        addItem(this.inventory, LOOT_ITEM, LOOT_PER_DEFEAT);
      }
    });
  }

  // Puts a whelp at the gate, or the nearest free tile to it, at full HP (PRD 07).
  private respawnWhelp(whelp: Whelp): void {
    const tile = this.freeTileNear({ col: ACADEMY_GATE_COL, row: ACADEMY_GATE_ROW }, whelp);
    whelp.respawnAt(centreOf(tile));
    restoreFullHp(whelp.stats);
  }

  // The open tile nearest `from` that no other whelp holds (REQ-28, edge cases). Pass `exclude` to ignore that whelp.
  private freeTileNear(from: TileCoord, exclude?: Whelp): TileCoord {
    const others = this.whelps.filter((w) => w !== exclude).map((w) => tileOf(w.position));
    return gateSpawnTile(from, this.gridSize, this.blockedTiles, others);
  }

  // Makes a whelp on a tile, with its own HUD strip (REQ-34). Its sprite is kept off the HUD camera, which draws only the strips.
  // The strip's slot number is its place in join order (the lobby lists joined devices in that same order).
  private addWhelp(tile: TileCoord): Whelp {
    // The colour follows join order, and the strip's portrait takes the same colour (same-screen-multiplayer-04).
    const color = whelpColor(this.whelps.length);
    const whelp = new Whelp(this, tile, color);
    const strip = new HudStrip(this, this.whelps.length + 1, color);
    this.whelps.push(whelp);
    this.hudStrips.push(strip);
    this.hudCamera.ignore(whelp.sprite);
    this.cameras.main.ignore(strip.objects);
    this.layoutHud(this.scale.width, this.scale.height);
    return whelp;
  }

  // Every creature at its spawn, at full HP, roaming.
  private freshCreatureStates(): CreatureState[] {
    this.hitBy = [];
    return CREATURE_SPAWNS.map((spawn) => createCreatureState(creatureSpawnPixels(spawn), findEnemyType(spawn.type), this.pickTarget));
  }

  // The shared camera (REQ-31): zooms to fit every living whelp, eases to that zoom, and centres on them as the map allows.
  // `snap` jumps straight to the zoom with no easing (on create and resize).
  private followWhelps(dtSec: number, snap = false): void {
    const cam = this.cameras.main;
    const living = this.whelps.filter((w) => w.stats.hp > 0).map((w) => w.position);
    const target = sharedZoom(living, { width: cam.width, height: cam.height }, CAMERA_PLAYER_ZOOM);
    this.zoom = easeZoom(this.zoom, target, dtSec, snap);
    cam.setZoom(this.zoom);
    const view = { width: cam.width / this.zoom, height: cam.height / this.zoom };
    const centre = sharedCentre(living, { width: MAP_WIDTH_PX, height: MAP_HEIGHT_PX }, view);
    cam.centerOn(centre.x, centre.y);
  }

  // Each joined whelp's strip shows that whelp's own values (REQ-34).
  private updateHud(): void {
    this.hudStrips.forEach((strip, i) => strip.update(this.whelps[i].stats));
  }

  private showJoinText(): void {
    this.joinText.setVisible(this.joinMessageSec > 0 && this.menuOwner === null);
  }

  // Sizes the map area above the strip, then the strips in the band below it, for the current screen size.
  private layout(width: number, height: number): void {
    const strip = stripHeight(height);
    this.fitCamera(width, height - strip);
    this.hudCamera.setViewport(0, 0, width, height);
    this.layoutHud(width, height);
    this.menu.layout(width, height);
    const fontPx = Math.max(12, Math.round(Math.min(width, height) * 0.04));
    this.joinText.setFontSize(fontPx).setOrigin(0.5, 0).setPosition(Math.round(width / 2), 8);
    if (this.whelps.length > 0) {
      this.followWhelps(0, true);
    }
  }

  // Divides the strip band into one slot per joined whelp, left to right (REQ-34).
  private layoutHud(width: number, height: number): void {
    const strip = stripHeight(height);
    const top = height - strip;
    hudSlots(this.hudStrips.length, width).forEach((slot, i) => this.hudStrips[i].layout(slot, top, strip));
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

  // The map camera covers the given area only (the screen above the strip). Its zoom is set by followWhelps.
  private fitCamera(width: number, height: number): void {
    const cam = this.cameras.main;
    cam.setViewport(0, 0, width, height);
  }
}

function newPlayer(device: DeviceId, whelp: Whelp): Player {
  return { device, whelp, attack: createAttackState(), aim: createAimState() };
}

// The world point at the centre of a tile.
function centreOf(tile: TileCoord): Vec2 {
  return { x: tile.col * TILE_SIZE + TILE_SIZE / 2, y: tile.row * TILE_SIZE + TILE_SIZE / 2 };
}
