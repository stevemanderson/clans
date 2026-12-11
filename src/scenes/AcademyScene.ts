import Phaser from "phaser";
import { CREATURE_SIZE } from "../config/creature";
import { MAP_BORDER_PX, TILE_SIZE } from "../config/map";
import { ACADEMY, MapDef } from "../config/maps";
import { KEYBOARD_DEVICE, WHELP_COLORS } from "../config/players";
import { WHELP_SIZE } from "../config/whelp";
import { XP_PER_DEFEAT } from "../config/xp";
import { LOOT_ITEM, LOOT_PER_DEFEAT } from "../config/loot";
import { ITEMS, ItemDef, START_GOLD } from "../config/items";
import { WHELP_RESPAWN_SEC } from "../config/respawn";
import { CREATURE_RESPAWN_MAX_SEC, CREATURE_RESPAWN_MIN_SEC } from "../config/creature";
import { Creature, creatureSpawnPixels } from "../entities/Creature";
import { GoalPanel } from "../entities/GoalPanel";
import { HudStrip } from "../entities/Hud";
import { Obstacles } from "../entities/Obstacles";
import { Props } from "../entities/Props";
import { drawGround } from "../entities/Ground";
import { mapSolids } from "../state/props";
import { ChestContext, ChestPage } from "../entities/ChestPage";
import { ShopContext, ShopPage } from "../entities/ShopPage";
import { PauseMenu } from "../entities/PauseMenu";
import { MENU_TEXT_DEPTH, MenuContext } from "../entities/MenuPage";
import { gameStore } from "../storage/gameStore";
import { saveSessionTo } from "../state/saveStore";
import { setSaveNotice, takeSaveNotice } from "../state/saveNotice";
import { saveMembersBack } from "../state/saveBack";
import { buildSession, canSaveIn, newSessionInfo, SessionInfo } from "../state/session";
import { ResultsScreen } from "../entities/ResultsScreen";
import { TrialSelect } from "../entities/TrialSelect";
import { menuPresses } from "../state/menu";
import { Projectile } from "../entities/Projectile";
import { playRestedText } from "../entities/RestedText";
import { playSwingArc } from "../entities/SwingArc";
import { activeClient } from "../net/active";
import { hostSnapshots } from "../net/remoteInputs";
import { SNAPSHOT_SEND_MS } from "../config/net";
import { buildSnapshot, effectBits, fitSnapshot, EventLog, EVENT_BURST, EVENT_FLASH_CREATURE, EVENT_FLASH_WHELP, EVENT_SWING, SHOT_ENEMY, SHOT_FIREBALL, SHOT_WHELP, snapshotMessage, type WorldView } from "../state/snapshot";
import { GEAR_LAYER_ORDER } from "../config/equipment";
import { SkillCharge } from "../entities/SkillCharge";
import { Fireball, playBurstRing } from "../entities/Fireball";
import { BodyView } from "../entities/Body";
import { MinionView } from "../entities/Minion";
import { NOTHING_RAISED_COLOR } from "../config/minion";
import { chooseCreatureTarget, createMinion, damageMinion, MinionState, minionDefeated, raisedBodies, raiseCentre, stepMinion, summonedTypes, whelpsInRing } from "../state/minion";
import { nearestOpenTile } from "../state/combat";
import { Body, bodyOnDefeat, stepBodies, validateBodyConfig } from "../state/body";
import { playBolt } from "../entities/BoltLine";
import { Whelp } from "../entities/Whelp";
import { DeviceFrame, InputActions } from "../input/InputActions";
import {
  createCreatureState,
  CreatureEnv,
  CreatureState,
  creatureHitsObstacle,
  damageCreature,
  isInContact,
  stepCreature,
} from "../state/creature";
import { aimSettings } from "../input/aimSettings";
import { aimKind } from "../state/aimSettings";
import { AimState, createAimState, mouseAimDir, nearestCreatureDir, nearestInAim, stepAutoAim, steerAim } from "../state/aim";
import { refundCooldown, skillMarkerTiles, skillRingTiles, boltEnd, boltTargets, burstTargets, chargeFraction, createSkillState, interruptSkill, isCharging, skillDamage, SkillState, stepSkill, sweepTargets, validateSkills } from "../state/skill";
import { SkillDef } from "../config/skills";
import { TOUCH_DEVICE } from "../config/players";
import { touchControls } from "../input/TouchControls";
import { AttackState, createAttackState, stepAttack } from "../state/combat";
import { CREATURE_TOUCH_PX, createProjectile, createSkillProjectile, ProjectileState, ProjectileTarget, stepProjectile } from "../state/projectile";
import { rangePx, validateWeapons } from "../state/weapons";
import { whelpTotals } from "../state/totals";
import { PROJECTILE_RADIUS_PX, WeaponDef } from "../config/weapons";
import { EffectDef } from "../config/effects";
import { ActiveEffects, applyEffect, effectColor, NO_EFFECTS, rollsEffect, stepEffects } from "../state/effects";
import { enemyAttack, enemyDamageTaken, enemyHitDamage } from "../state/enemy-attack";
import { armourDefence, resistances, resistTo, scaleEffect } from "../state/armour";
import { GroundLoot } from "../entities/GroundLoot";
import { boxHitsBlockedTile, createBlockedTiles, GridSize, openTileCentres, segmentHitsBlockedTile, TileCoord } from "../state/obstacles";
import { mapSizePx, validateMap } from "../state/maps";
import { Fixture, nearestFixture, ownsFixture } from "../state/fixtures";
import { HitSource } from "../config/reactive";
import { guardedDamage, reactTo, stepReactive } from "../state/reactive";
import { enemyArmour, enemyWeapon, findEnemyType, hitboxOf, markSeen, validateEnemyTypes } from "../state/enemy-types";
import { hudSlots, stripHeight } from "../state/hud";
import { easeZoom, sharedCentre, sharedZoom } from "../state/camera";
import { CAMERA_PLAYER_ZOOM } from "../config/camera";
import { validateOverlays } from "../state/gear";
import { addItem, createInventory, createStartingInventory, equippedWeapon, validateItems } from "../state/inventory";
import { DeviceId, gateSpawnTile, tileOf } from "../state/players";
import { createReadyState, isReady, markMustReenter, ReadyState, stepReady } from "../state/ready";
import { createPartyMember, createParty, findMember, Party, PartyMember, swapSkill } from "../state/party";
import { createShop, restockShop, Shop, validateShopConfig } from "../state/shop";
import { clanHitEffects, clanMinionLife, clanSkillDef, findClan } from "../state/clans";
import { refreshPassives, whelpClan } from "../state/passives";
import { Clan, CLANS } from "../config/clans";
import { allWhelpsReady, CountdownPresses, GroupPhase, resultsDismissedBy, stepCountdown, stepTrialSelect, TrialSelectPresses } from "../state/phase";
import { COUNTDOWN_SEC } from "../config/countdown";
import { TrialDef, TRIALS } from "../config/trials";
import { goalProgress, GoalProgress, markCompleted, trialComplete, trialDefeats, validateTrials } from "../state/trials";
import { firstHitPerCreature, FrameHit } from "../state/credit";
import { giveTrialRewards, RewardGrant } from "../state/rewards";
import { earnTrialGoals } from "../state/skillPoints";
import { skillDefFor, validateSkillTrees } from "../state/skillTree";
import { createRunXp, formatTrialTime, grantRunXp, groupWiped, runSummary, tickTrialTimer, TrialOutcome, trialOutcome } from "../state/trialRun";
import { RespawnTimer, randomRespawnSec, tickRespawn } from "../state/respawn";
import { validateXpTable } from "../state/xp";
import { stageNotice, validateStageTable } from "../state/stage";
import { validateArt } from "../state/whelpArt";
import { contactDamageTaken, createWhelpStats, heal, maxHpTotal, restoreFullHp, takeDamage, validateMoveSpeed, validateStatTable } from "../state/whelpStats";
import { Blocked, mapBounds, Vec2 } from "../state/movement";
import { CSS, FONT_FAMILY } from "../config/theme";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;
// Placeholder floor colour for the front door (Academy and Trials 03, scope). Real art is later work.
const DOOR_COLOR = 0xd9c25a;
// The ready area's placeholder floor mark (Academy and Trials 06, REQ-80): real art is later work.
const READY_AREA_COLOR = 0x4caf50;

// One joined player: the device that drives a whelp, that whelp's own attack and aim (same-screen-multiplayer-01, REQ-30),
// and its respawn timer, which is set while the whelp is down (same-screen-multiplayer-03, REQ-35).
interface Player {
  device: DeviceId;
  // Join order (Academy and Trials 04, REQ-78): which dorm's fixtures, such as its bed, are this whelp's own.
  owner: number;
  // The member's clan (Clans 01), whose attributes change this whelp's hits (Clans 02).
  clan: Clan;
  // Status effects on the whelp from enemy hits (Status effects 02, REQ-118). Scene-only: cleared when it goes down.
  effects: ActiveEffects;
  whelp: Whelp;
  attack: AttackState;
  aim: AimState;
  respawn: RespawnTimer;
  // The equipped skill from the party member's slot (Clan skills 01, REQ-133), or null when it is empty, with its charge state and
  // the meter and aim marker drawn while it charges (REQ-142).
  skillDef: SkillDef | null;
  skill: SkillState;
  charge: SkillCharge;
}

// One spit projectile in flight, with the whelp that fired it, so a hit gives that whelp the kill credit (PRD 14).
interface LiveProjectile {
  state: ProjectileState;
  shape: Projectile;
  owner: Whelp;
  // The weapon's status effect, applied to the creature the projectile hits (Status effects 01, REQ-110).
  effect?: EffectDef;
  // The shooter's clan on-hit effects, rolled on the hit too (Clans 02, REQ-129).
  clanEffects: EffectDef[];
}

// One fireball in flight (Clan skills 02, REQ-150), with the whelp that threw it, so its burst credits that whelp. The damage and the
// burst radius are set when it is thrown, from the whelp's totals at that time, as for a projectile (PRD 17).
interface LiveFireball {
  state: ProjectileState;
  shape: Fireball;
  owner: Whelp;
  damage: number;
  radiusPx: number;
}

// One raised minion (Raise Dead 03, REQ-180): its state, the sprite that shows it, and the whelp it fights for, which gets its kills.
interface LiveMinion {
  state: MinionState;
  view: MinionView;
  owner: Player;
}

// One lingering body on the map (Raise Dead 01, REQ-162): its state and the sprite that shows it.
interface LiveBody {
  state: Body;
  view: BodyView;
}

// One enemy projectile in flight (Status effects 02). Its damage is the enemy's raw hit; the whelp's Defence comes off when it lands.
interface EnemyProjectile {
  state: ProjectileState;
  shape: Projectile;
  effect?: EffectDef;
}

// Loot lying on the map, with the whelp that earned it and the tile it lies on (PRD 16, REQ-64).
interface GroundDrop {
  tile: TileCoord;
  item: ItemDef;
  count: number;
  owner: Whelp;
  shape: GroundLoot;
}

// Every save goes through this chain, one at a time (Persistence 04).
let saveQueue: Promise<void> = Promise.resolve();

// The world scene for any map (Academy and Trials 02): a flat ground grid inside a visible boundary, with the map definition's obstacles (PRD 05).
// After the lobby, every whelp starts in the Academy, its own safe dorm room, not the training ground (Academy and Trials 03, REQ-74, REQ-76).
// A safe map's attack input does nothing and it has no creatures or loot. Once every joined whelp stands in the Academy's ready area, the
// front door opens the Trial select menu, driven by every joined device together; a pick starts that Trial after a countdown (Academy and
// Trials 07, REQ-81, REQ-82; Academy and Trials 08, REQ-83). A Trial shows its goal progress on screen and completes once every goal is
// met: the group returns at once to its dorm rooms, keeping its progress, and the Trial is marked completed (Academy and Trials 10, REQ-87, REQ-97).
// A Trial timer counts the run from the end of the countdown, and the pause menu freezes it. When every joined whelp is down at the same
// moment, the Trial fails and the group returns to its dorm rooms at full HP, keeping its XP and items (Academy and Trials 11, REQ-89, REQ-98).
// Either end first holds play still under a results or failure screen with the time and each player's XP gained in the run, until any
// joined device's confirm sends the group home (Academy and Trials 12, REQ-90, REQ-92, REQ-93).
// The starting whelp moves from its spawn point, driven by named input actions (PRD 03). Each joined whelp has its own bottom status strip showing its HP, level and XP (PRD 04, PRD 02).
// One wild creature roams the map, engages the nearest whelp in range and hits it on contact (PRD 06).
// The attack swings along the aim (mouse or right stick, PRD 13) and hits the nearest creature in reach and inside the aim cone.
// The whelp's equipped weapon sets what an attack does (PRD 14, PRD 16): the sword swings at close range, and the bow fires a projectile along the aim.
// A defeated whelp respawns at the gate (PRD 07); in a Trial, at the start tile, and its monsters stay down (Academy and Trials 09, REQ-86, REQ-88).
// Each creature the whelp defeats grants XP, and the whelp levels up at the thresholds in config/xp.ts (PRD 08).
// Each defeat also drops the loot item into the killing whelp's bag (REQ-32). If the bag is full, the drop stays on the map for that whelp to pick up (PRD 16, REQ-64). The menu action opens a pause menu that freezes play (PRD 09).
// The pause menu is a row of tabs, one page each, switched by mouse click, LB/RB or Q/R (PRD 10).
// Each level reached grants a stat point, spent on the Stats tab. Attack sets the damage of each swing, and Defence reduces contact damage (PRD 11).
// Each creature takes its stats from its enemy type in config/enemy-types.ts, and the Bestiary tab lists those types (PRD 12).
// Same-screen multiplayer (slice 01): the lobby (LobbyScene) joins the devices, and each joined device starts with a whelp, up to four.
// Joining only happens in the lobby; there is no mid-game join (Academy and Trials 03, REQ-77). Each whelp is driven only by its own
// device (REQ-30). A joystick that is unplugged freezes its whelp until the same joystick comes back (REQ-37). The menu opens from any joined device,
// and the device that opened it drives the tabs (REQ-36).
// The shared camera zooms in close on a lone whelp, and zooms out just far enough to keep every living whelp in view as several spread (same-screen-multiplayer-02, REQ-31).
// Each joined whelp has its own status strip (REQ-34).
// Per-whelp progression (same-screen-multiplayer-03): each whelp has its own XP, level, stat points, inventory and loot. Creatures are shared,
// and any whelp can attack any creature in reach. A creature goes for the nearest whelp that is up. The whelp credited with a defeat
// gets the XP and the loot (REQ-32): the first hitter in the last frame that landed a hit on that creature. A defeated whelp respawns at the gate on its own timer, and the others keep playing (REQ-35).
export class AcademyScene extends Phaser.Scene {
  // Every whelp on the map, in the order they came in. The first is the starting whelp.
  whelps: Whelp[] = [];
  private players: Player[] = [];
  // Each joined whelp's progress, outside the scene (Academy and Trials 01, REQ-94). Set by init, from the lobby.
  // Starting the scene again with the same party keeps every whelp's level, XP, stats and bag.
  party!: Party;
  // The map this run plays on (Academy and Trials 02, REQ-95). Set by init; defaults to the first Trial's map.
  map!: MapDef;
  // The Trial this run is, or null on a map that is not a Trial, such as the Academy (Academy and Trials 09). In a
  // Trial, monsters stay down once defeated (REQ-86) and a whelp respawns at the start tile (REQ-88).
  private trial: TrialDef | null = null;
  // The group's completed Trials, by id (Academy and Trials 10, REQ-97). Held in memory, passed from run to run
  // through init like the party.
  private completed: ReadonlySet<string> = new Set();
  // The enemy types the group has defeated, by type id (PRD 12b, REQ-99): shared by every player, held in memory for
  // the session and carried from scene to scene like the completed set. The Bestiary shows the rest as "???".
  private seen: ReadonlySet<string> = new Set();
  // The goal lines in a Trial (REQ-87), or null on a map that is not a Trial.
  private goalPanel: GoalPanel | null = null;
  // Seconds of play since the countdown ended (Academy and Trials 11, REQ-89). The countdown ends by restarting the
  // scene on the Trial, so the timer starts at zero in create(). Ticked only on frames that play, and its last value
  // is the run's time, since a completed or failed Trial stops play under the results or failure screen that frame.
  private trialSeconds = 0;
  // XP each joined player gained in this Trial, parallel to `players` (Academy and Trials 12, REQ-90, REQ-92). Starts
  // at zero in create(), so it counts from the end of the countdown.
  private runXp: number[] = [];
  // The results and failure screen (Academy and Trials 12), and the completed set the group takes home once it is
  // dismissed: the set with this Trial added after a completion, unchanged after a failure.
  private results!: ResultsScreen;
  private completedOnReturn: ReadonlySet<string> = new Set();
  creatures!: Creature[];
  private creatureStates!: CreatureState[];
  // Seconds until each creature returns, parallel to creatureStates. Null while the creature is alive (same-screen-multiplayer-03).
  private creatureRespawn: RespawnTimer[] = [];
  private creatureEnv!: CreatureEnv;
  // The whelp credited with each creature's defeat, set from the hits of each frame (kill credit, PRD 13 interim; REQ-32).
  private hitBy: (Whelp | undefined)[] = [];
  // The whelp whose hit last poisoned each creature (Status effects 01). A poison tick that defeats a creature credits it.
  private poisonedBy: (Whelp | undefined)[] = [];
  // Spit projectiles in flight. A whelp's own projectiles are cleared when it respawns (PRD 14).
  private projectiles: LiveProjectile[] = [];
  // The bodies of defeated creatures, apart from the creature list (Raise Dead 01, REQ-162). Cleared with the scene.
  private bodies: LiveBody[] = [];
  // The minions raised from them, apart from the creatures and the bodies (Raise Dead 03, REQ-180). Cleared with the scene.
  private minions: LiveMinion[] = [];
  // Fireballs in flight (Clan skills 02). A whelp's own are cleared when it respawns.
  private fireballs: LiveFireball[] = [];
  // Enemy projectiles in flight (Status effects 02, REQ-117). They hit whelps only, and fly on when their target goes down.
  private enemyProjectiles: EnemyProjectile[] = [];
  // Loot on the map, dropped when a bag was full at a defeat (PRD 16, REQ-64). Each waits for its owner to walk onto it.
  private groundLoot: GroundDrop[] = [];
  // Snapshots for the joiners (Network play 04a): the events since the last send, the number of the last snapshot sent and the clock to the next.
  private netEvents = new EventLog();
  private snapTick = 0;
  private snapClockMs = 0;
  // The hits landed this frame, in frame order. The first hit on each creature is the one credited (REQ-32 edge case).
  private frameHits: FrameHit<Whelp>[] = [];
  private gridSize!: GridSize;
  private blockedTiles!: ReadonlySet<string>;
  private pickTarget!: () => Vec2;
  // Every usable fixture on this map, such as each dorm's bed (Academy and Trials 04, REQ-78). Empty on a map with no dorms.
  private fixtures: Fixture[] = [];
  obstacles!: Obstacles;
  actions!: InputActions;
  // One status strip per joined whelp, in join order (REQ-34).
  private hudStrips: HudStrip[] = [];
  private hudCamera!: Phaser.Cameras.Scene2D.Camera;
  // The saved session this game saves to (Persistence 02), or null until its first save. It rides through scene data like the party.
  private session: SessionInfo | null = null;
  // A message about saving, shown for a few seconds in a corner of the screen (a save that could not be kept says so).
  private noticeText!: Phaser.GameObjects.Text;
  private noticeSec = 0;
  // The zoom the camera is at now. It eases toward the zoom the whelps need, so changes are smooth (REQ-31).
  private zoom = 1;
  private whelpBlocked!: Blocked;
  private menuContext!: MenuContext;
  private menu!: PauseMenu;
  // The player whose device opened the menu, or null while the menu is closed.
  private menuOwner: Player | null = null;
  private chestContext!: ChestContext;
  private chest!: ChestPage;
  // The player whose device opened a chest (Academy and Trials 05, REQ-79), or null while none is open.
  private chestOwner: Player | null = null;
  // The shop record (Shop 02, REQ-107): the shopkeeper's gold and stock. Lives outside the scene and rides through
  // init data like the completed set, so it is as the group left it after a Trial.
  private shop!: Shop;
  private shopContext!: ShopContext;
  private shopPage!: ShopPage;
  // The player whose device opened the shop (Shop 02, REQ-108), or null while it is closed.
  private shopOwner: Player | null = null;
  // The group phase (Academy and Trials 07, REQ-81, REQ-82): every joined whelp is always in the same phase.
  // Set from the map on create; moves to "trialSelect" when every joined whelp is ready, and to "trial" by
  // restarting the scene on the picked Trial's map.
  private phase: GroupPhase = "academy";
  private trialSelect!: TrialSelect;
  // The one cursor every joined device moves together (REQ-82).
  private trialSelectCursor = 0;
  // The Countdown phase's timer and picked Trial (Academy and Trials 08, REQ-83), ticked by the frame time
  // like a respawn timer. Set by openCountdown() and only meaningful while phase is "countdown".
  private countdownSecondsLeft = 0;
  private countdownTrial: TrialDef | null = null;
  // Each joined whelp's readiness, with the re-enter rule applied (Academy and Trials 06, REQ-80; Academy and
  // Trials 07, REQ-82), parallel to `players`. Stepped once per frame in computeReady().
  private readyStates: ReadyState[] = [];
  private readyFlags: boolean[] = [];

  constructor() {
    super("AcademyScene");
  }

  // The lobby builds the party and passes it in. Started without one (the keyboard-only default), the Academy
  // makes a one-member party for the keyboard (Academy and Trials 01 edge cases).
  // The lobby also picks the map to run (Academy and Trials 02, REQ-95). A Trial run passes its Trial instead, and
  // plays that Trial's map (Academy and Trials 09, REQ-84). Started with neither, this plays the first Trial.
  // The group's completed Trials ride along the same way (Academy and Trials 10, REQ-97), empty when not given, and
  // so do the enemy types it has seen (PRD 12b, REQ-99) and the shop (Shop 02, REQ-107), fresh from config when not given.
  init(data?: {
    party?: Party;
    map?: MapDef;
    trial?: TrialDef;
    completed?: ReadonlySet<string>;
    seen?: ReadonlySet<string>;
    shop?: Shop;
    session?: SessionInfo;
  }): void {
    this.party = data?.party?.length ? data.party : createParty([KEYBOARD_DEVICE]);
    this.completed = data?.completed ?? new Set();
    this.shop = data?.shop ?? createShop();
    this.seen = data?.seen ?? new Set();
    this.session = data?.session ?? null;
    this.trial = data?.trial ?? (data?.map ? null : TRIALS[0]);
    this.map = this.trial?.map ?? data!.map!;
  }

  create(): void {
    // A scene instance is reused when it restarts, so the per-game state starts empty each time.
    this.whelps = [];
    this.netEvents = new EventLog();
    this.snapTick = hostSnapshots.tick;
    this.snapClockMs = 0;
    this.hudStrips = [];
    this.players = [];
    this.menuOwner = null;
    this.chestOwner = null;
    this.shopOwner = null;
    this.hitBy = [];
    this.poisonedBy = [];
    this.projectiles = [];
    this.bodies = [];
    this.minions = [];
    this.fireballs = [];
    this.enemyProjectiles = [];
    this.groundLoot = [];
    this.frameHits = [];
    this.trialSeconds = 0;
    this.runXp = createRunXp(this.party.length);
    this.completedOnReturn = this.completed;
    // Academy to start; a Trial's map starts straight into "trial" (Academy and Trials 07, REQ-81).
    this.phase = this.map.safe ? "academy" : "trial";
    this.trialSelectCursor = 0;
    this.countdownSecondsLeft = 0;
    this.countdownTrial = null;
    this.readyStates = [];
    this.readyFlags = [];

    // Checked before anything is placed, so a bad layout fails at startup (PRD 05 edge cases).
    validateXpTable();
    validateStageTable();
    validateArt();
    validateStatTable();
    validateMoveSpeed();
    validateEnemyTypes();
    validateWeapons();
    validateSkills();
    validateSkillTrees();
    validateBodyConfig();
    validateItems();
    validateOverlays(ITEMS);
    validateTrials();
    validateShopConfig();
    // The map definition drives size, obstacles, start and respawn tiles, and creature spawns (Academy and Trials 02, REQ-95).
    validateMap(this.map);
    const spawn = this.map.start;
    const grid: GridSize = { cols: this.map.cols, rows: this.map.rows };
    const blockedTiles = createBlockedTiles(mapSolids(this.map));
    this.whelpBlocked = (center: Vec2) => boxHitsBlockedTile(center, WHELP_SIZE / 2, TILE_SIZE, blockedTiles);
    this.gridSize = grid;
    this.blockedTiles = blockedTiles;
    this.fixtures = (this.map.dorms ?? []).flatMap((dorm) => [
      { kind: "bed" as const, owner: dorm.owner, tile: dorm.bed },
      { kind: "chest" as const, owner: dorm.owner, tile: dorm.chest },
    ]);
    // The shopkeeper has no owner, so any whelp can use it (Shop 02, REQ-104).
    if (this.map.shopkeeper) {
      this.fixtures.push({ kind: "shop", owner: null, tile: this.map.shopkeeper });
    }

    // Roam targets are open tile centres.
    const roamTiles = openTileCentres(blockedTiles, grid, TILE_SIZE);
    const pickTarget = (): Vec2 => roamTiles[Math.floor(Math.random() * roamTiles.length)];
    this.pickTarget = pickTarget;

    const groundGraphics = this.drawMap();
    const painted = this.map.ground ? [drawGround(this, this.map.ground, grid.cols, grid.rows)] : [];
    this.obstacles = new Obstacles(this, this.map.obstacles);
    const props = new Props(this, this.map.props ?? []);
    this.creatureStates = this.freshCreatureStates();
    this.creatureRespawn = this.creatureStates.map(() => null);
    this.creatures =this.creatureStates.map((state) => new Creature(this, state));
    this.creatures.forEach((creature, i) => (creature.onFlash = () => this.netEvents.add(EVENT_FLASH_CREATURE, i)));
    this.creatures.forEach((creature, i) => creature.show(this.creatureStates[i]));
    this.creatureEnv = {
      bounds: mapBounds(CREATURE_SIZE / 2, grid.cols, grid.rows),
      isBlocked: (center: Vec2) => creatureHitsObstacle(center, blockedTiles),
      blockedTiles,
      pickTarget,
    };
    this.actions = new InputActions(this);
    // Seats on other screens (Network play 03) are read through InputActions, from the store the lobby bound when the host started. The Academy
    // does not bind or rebuild it: a restart for a Trial would otherwise let a new joiner take the seat of one who left.

    // Two cameras. The main camera shows the map above the strip, so the strip never covers the whelps (REQ-14).
    // The HUD camera draws the strips at zoom 1, so they stay fixed to the screen. Each camera ignores the other's objects.
    this.menuContext = { inventory: createInventory(), stats: createWhelpStats(), gearAtOpen: whelpTotals(createWhelpStats(), createStartingInventory()), seen: this.seen, clan: CLANS[0], skill: null, member: createPartyMember(KEYBOARD_DEVICE, 0), sex: "male", outline: 0xffffff, gold: 0, effects: NO_EFFECTS, controls: { device: KEYBOARD_DEVICE, padId: null, raw: [] } }; // Swapped for the opener's stats, inventory, gear, clan and gold, and the group's latest seen set, when the menu opens.
    this.menu = new PauseMenu(this, this.menuContext);
    this.chestContext = { chest: [], bag: [], clan: CLANS[0] }; // Swapped for the opener's chest and bag when a chest opens (REQ-79).
    this.chest = new ChestPage(this, this.chestContext);
    this.shopContext = { member: null, shop: this.shop }; // Set to the opener's member and clan when the shop opens (REQ-104).
    this.shopPage = new ShopPage(this, this.shopContext);
    this.trialSelect = new TrialSelect(this, TRIALS, this.completed);
    this.goalPanel = this.trial ? new GoalPanel(this, this.trial.goals.length) : null;
    this.results = new ResultsScreen(this, this.party.map((m) => m.color));
    this.noticeText = this.add.text(8, 8, "", { fontFamily: FONT_FAMILY, color: CSS.notice, backgroundColor: CSS.backdrop }).setDepth(MENU_TEXT_DEPTH + 10).setVisible(false);
    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, "hud");
    this.cameras.main.ignore([
      this.noticeText,
      ...this.menu.objects,
      ...this.chest.objects,
      ...this.shopPage.objects,
      ...this.trialSelect.objects,
      ...(this.goalPanel?.objects ?? []),
      ...this.results.objects,
    ]);
    // Rule: any new map-space object must be added to this ignore list, or the HUD camera draws a copy on the strip.
    // Whelp sprites and HUD strips are added as each whelp is made (addWhelp).
    this.hudCamera.ignore([groundGraphics, ...painted, ...this.obstacles.objects, ...props.objects, ...this.creatures.flatMap((c) => c.objects)]);

    // One whelp per member of the party (same-screen-multiplayer-01), showing that member's progress (Academy and
    // Trials 01, REQ-94). On a map with dorm rooms, each whelp appears on its own room's spawn tile, by join
    // order (Academy and Trials 03, REQ-76); otherwise, on the open tile nearest the map's start tile.
    this.party.forEach((member, i) => {
      const tile = this.map.dorms ? this.map.dorms.find((d) => d.owner === i)!.spawn : this.freeTileNear(spawn);
      this.players.push(newPlayer(i, member, this.addWhelp(tile, member), new SkillCharge(this)));
      this.hudCamera.ignore(this.players[i].charge.objects);
    });
    this.readyStates = this.players.map(() => createReadyState());
    this.readyFlags = this.players.map(() => false);
    this.layout(this.scale.width, this.scale.height);

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      this.layout(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    // Leaving from the Academy (Persistence 02, REQ-PER-6): a closed or hidden tab saves the group, best effort, as the browser may
    // stop the write. Only a game that has saved before does, so opening and closing a new game does not fill the list.
    // On the results screens the run's completion waits in completedOnReturn, so that is what is kept. A shop, chest or menu page left open
    // is not a state to keep, so a hidden tab saves only with none open (a closed tab saves what it has).
    const onLeave = (): void => {
      const afterRun = this.phase === "results" || this.phase === "failed";
      if (afterRun || (this.session && canSaveIn(this.phase))) {
        this.saveGroup(afterRun ? this.completedOnReturn : this.completed);
      }
    };
    const onHidden = (): void => {
      if (document.visibilityState === "hidden" && !this.pageOpen()) {
        onLeave();
      }
    };
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("visibilitychange", onHidden);
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.actions.destroy();
    });
  }

  update(_time: number, delta: number): void {
    const dtSec = delta / 1000;
    this.actions.update();
    this.sendSnapshot(delta);
    this.showSaveNotice(dtSec);
    // A held direction repeats only while a menu, a page or a list is up. Each branch below says so for the next frame.
    this.actions.setMenuOpen(false);

    // While the Trial select menu is open, nothing else runs, and neither the pause menu nor a chest can open
    // (Academy and Trials 07, REQ-81, edge cases).
    if (this.phase === "trialSelect") {
      this.interruptSkills();
      this.actions.setMenuOpen(true);
      this.updateTrialSelect();
      return;
    }
    // The Countdown phase (Academy and Trials 08, REQ-83) also freezes play; a cancel returns to Trial select
    // rather than the Academy, so it is kept separate from the trialSelect branch above.
    if (this.phase === "countdown") {
      this.interruptSkills();
      this.actions.setMenuOpen(true);
      this.updateCountdown(dtSec);
      return;
    }
    // The results and failure screens hold play still, and the pause menu can't open over them, since this returns
    // before the menu gate (Academy and Trials 12, edge cases). The Trial timer stops with them.
    if (this.phase === "results" || this.phase === "failed") {
      this.interruptSkills();
      this.actions.setMenuOpen(true);
      this.updateResults();
      return;
    }

    // While the menu, a chest or the shop is open, nothing else runs: no whelp moves, and every creature holds still
    // (PRD 09, REQ-27; Academy and Trials 05, REQ-79; Shop 02, REQ-108). Each gets the opener's presses, so it
    // responds only to that device (REQ-36), and only one of them is ever open at once.
    if (this.updateMenu() || this.updateChest() || this.updateShop()) {
      this.interruptSkills();
      this.whelps.forEach((w) => w.stand());
      this.actions.setMenuOpen(true);
      return;
    }

    // Past the pause gate, so the pause menu freezes the Trial timer as it freezes play (REQ-89).
    if (this.trial) {
      this.trialSeconds = tickTrialTimer(this.trialSeconds, dtSec);
    }
    this.frameHits = [];
    this.movePlayers(dtSec);
    this.pickUpLoot();
    this.stepProjectiles(dtSec);
    this.stepFireballs(dtSec);
    this.stepMinions(dtSec);
    this.stepEnemyProjectiles(dtSec);
    this.creditFrameHits();
    this.stepCreatures(dtSec);
    this.stepBodyTimes(dtSec);
    this.settleDefeats(dtSec);
    // In a Trial, a defeated monster stays down for the rest of the run (Academy and Trials 09, REQ-86).
    if (!this.trial) {
      this.respawnCreatures(dtSec);
    }
    this.creatures.forEach((creature, i) => creature.show(this.creatureStates[i], this.time.now / 1000));
    this.players.forEach((p) => p.whelp.showEffect(effectColor(p.effects, this.time.now / 1000)));
    if (this.checkTrialEnd()) {
      return;
    }

    // Every joined whelp ready opens the Trial select menu and freezes play, the same frame it happens, the
    // same way checkTrialEnd() completes a Trial the frame its last goal is met (Academy and Trials 07, REQ-81).
    this.readyFlags = this.computeReady();
    if (this.phase === "academy" && allWhelpsReady(this.readyFlags)) {
      this.openTrialSelect();
      return;
    }

    this.updateHud();
    this.followWhelps(dtSec);
  }

  // One menu at a time. A joined device's menu press opens it when it is closed, and that device owns it. Only the owner's menu press
  // closes it, so the other players' menu presses do nothing while it is open. Then this frame's presses go to the owner's device.
  // True while the menu is open.
  private updateMenu(): boolean {
    if (!this.menuOwner) {
      // A whelp that is down cannot open the menu (REQ-35), and a chest or the shop already open takes the one page there is.
      if (!this.pageOpen()) {
        const opener = this.players.find((p) => p.respawn === null && this.actions.frame(p.device)?.pressed.has("menu"));
        if (opener) {
          this.openMenu(opener);
        }
      }
    } else if (!this.menu.capturing() && this.actions.frame(this.menuOwner.device)?.pressed.has("menu")) {
      this.closeMenu();
    }
    if (!this.menuOwner) {
      return false;
    }

    // The owner's frame carries its presses. Only the keyboard device's frame has a mouse click, so only the keyboard can click the tabs (REQ-36).
    // Cancel closes the whole menu when the page does not use it (PRD 16, REQ-60).
    const frame = this.actions.frame(this.menuOwner.device);
    this.menuContext.controls.raw = frame?.raw ?? [];
    this.menuContext.controls.padId = this.actions.padId(this.menuOwner.device);
    const close = this.menu.frame(menuPresses(frame), menuPresses(frame && { pressed: frame.fixedPressed, pointerPressed: null }));
    if (close) {
      this.closeMenu();
    }
    return true;
  }

  private openMenu(owner: Player): void {
    this.menuOwner = owner;
    this.menuContext.effects = owner.effects;
    this.menuContext.stats = owner.whelp.stats;
    this.menuContext.inventory = owner.whelp.inventory;
    this.menuContext.gearAtOpen = whelpTotals(owner.whelp.stats, owner.whelp.inventory, owner.clan);
    // The players are in party order.
    this.menuContext.member = this.party[this.players.indexOf(owner)]!;
    this.menuContext.seen = this.seen;
    this.menuContext.clan = owner.clan;
    this.menuContext.skill = owner.skillDef;
    const member = findMember(this.party, owner.device);
    this.menuContext.gold = member?.gold ?? START_GOLD;
    this.menuContext.sex = member?.sex ?? "male";
    this.menuContext.outline = member?.color ?? 0xffffff;
    this.menuContext.controls = { device: owner.device, padId: this.actions.padId(owner.device), raw: [] };
    this.menu.openMenu();
  }

  private closeMenu(): void {
    if (this.menuOwner) {
      this.applySkillChoice(this.menuOwner);
    }
    this.menuOwner = null;
    this.menu.closeMenu();
  }

  // The skill picked on the Skills tab reaches the whelp when the menu closes (Raise Dead 02, REQ-172). The party member's slot takes it
  // only if it has unlocked it, and the whelp's skill changes with it. The slot keeps its running cooldown and any charge
  // ends with none started, so a swap is never a free reset (REQ-173). The same choice changes nothing, except that an upgrade bought
  // meanwhile reaches the skill it changes (Skill tree 03, REQ-TREE-6).
  private applySkillChoice(owner: Player): void {
    const chosen = this.menuContext.skill;
    const member = findMember(this.party, owner.device);
    if (!member) {
      return;
    }
    // A passive bought meanwhile joins the clan's attributes (Skill tree 04, REQ-TREE-6). Its stat bonuses were set when it was bought.
    refreshPassives(member);
    owner.clan = whelpClan(member);
    const next = swapSkill(member, owner.skillDef?.id ?? null, chosen?.id ?? null, owner.skill);
    if (chosen && next) {
      owner.skillDef = skillDefFor(member, chosen.id);
      owner.skill = next;
      owner.charge.hide();
    } else if (owner.skillDef) {
      owner.skillDef = skillDefFor(member, owner.skillDef.id);
      // An upgrade can change the charge time, so a charge begun before the menu opened ends with none started, as a swap's does.
      if (isCharging(owner.skill)) {
        owner.skill = interruptSkill(owner.skill);
        owner.charge.hide();
      }
    }
  }

  // One chest at a time, like the pause menu (Academy and Trials 05, REQ-79). Only the owner's device drives it,
  // and cancel always closes it (the chest page has nothing else to close first).
  private updateChest(): boolean {
    if (!this.chestOwner) {
      return false;
    }
    const close = this.chest.frame(menuPresses(this.actions.frame(this.chestOwner.device)));
    if (close) {
      this.closeChest();
    }
    return true;
  }

  private openChest(owner: Player): void {
    this.chestOwner = owner;
    this.chestContext.chest = owner.whelp.chest;
    this.chestContext.bag = owner.whelp.inventory.bag;
    this.chestContext.clan = owner.clan;
    this.chest.openChest();
  }

  private closeChest(): void {
    this.chestOwner = null;
    this.chest.closeChest();
  }

  // True while any full-screen page is open: the pause menu, a chest or the shop. Only one is ever open (REQ-108).
  private pageOpen(): boolean {
    return this.menuOwner !== null || this.chestOwner !== null || this.shopOwner !== null;
  }

  // One shop page at a time, like a chest (Shop 02, REQ-108). Only the opener's device drives it. Cancel closes the
  // submenu first, then the page.
  private updateShop(): boolean {
    if (!this.shopOwner) {
      return false;
    }
    const close = this.shopPage.frame(menuPresses(this.actions.frame(this.shopOwner.device)));
    if (close) {
      this.closeShop();
    }
    return true;
  }

  private openShop(owner: Player): void {
    this.shopOwner = owner;
    this.shopContext.member = findMember(this.party, owner.device) ?? null;
    this.shopContext.clan = owner.clan;
    this.shopPage.openShop();
  }

  private closeShop(): void {
    this.shopOwner = null;
    this.shopPage.closeShop();
  }

  // Each joined whelp's readiness this frame, with the re-enter rule applied (Academy and Trials 06, REQ-80;
  // Academy and Trials 07, REQ-82 edge case): a whelp whose device just canceled out of Trial select does not
  // read ready again until it leaves the ready area and steps back in.
  private computeReady(): boolean[] {
    return this.players.map((p, i) => {
      const raw = isReady(tileOf(p.whelp.position), this.map.readyArea);
      const step = stepReady(this.readyStates[i], raw);
      this.readyStates[i] = step.state;
      return step.ready;
    });
  }

  // Opens the Trial select menu on the first Trial, freezing play (Academy and Trials 07, REQ-81).
  private openTrialSelect(): void {
    this.phase = "trialSelect";
    this.trialSelectCursor = 0;
    this.trialSelect.openMenu();
    this.trialSelect.render(this.trialSelectCursor);
  }

  private closeTrialSelect(): void {
    this.phase = "academy";
    this.trialSelect.closeMenu();
  }

  // Every joined device drives the one shared cursor and the pick (Academy and Trials 07, REQ-82). A cancel
  // closes the menu and that device's whelp must leave and re-enter the ready area before it is ready again.
  // A pick opens the Countdown phase on that Trial, rather than starting it at once (Academy and Trials 08, REQ-83).
  private updateTrialSelect(): void {
    const presses: TrialSelectPresses[] = this.players.map((p) => {
      const mp = menuPresses(this.actions.frame(p.device));
      const clickRow = mp.click ? this.trialSelect.rowAt(mp.click.x, mp.click.y) : -1;
      return { up: mp.up, down: mp.down, confirm: mp.confirm, cancel: mp.cancel, clickRow: clickRow >= 0 ? clickRow : null };
    });
    // The wheel moves the cursor too, stopping at the ends rather than wrapping.
    const wheeled = Math.max(0, Math.min(TRIALS.length - 1, this.trialSelectCursor + this.trialSelect.takeWheel()));
    const step = stepTrialSelect(wheeled, TRIALS.length, presses);
    this.trialSelectCursor = step.cursor;
    this.trialSelect.render(this.trialSelectCursor);

    if (step.canceledDevice !== null) {
      this.readyStates[step.canceledDevice] = markMustReenter();
      this.closeTrialSelect();
      return;
    }
    if (step.pickedDevice !== null) {
      this.openCountdown(TRIALS[this.trialSelectCursor]);
    }
  }

  // A pick starts the Countdown phase on that Trial, with the cursor staying put on the picked row (Academy
  // and Trials 08, REQ-83). The list stays open underneath; TrialSelect draws the countdown over it.
  private openCountdown(trial: TrialDef): void {
    this.phase = "countdown";
    this.countdownTrial = trial;
    this.countdownSecondsLeft = COUNTDOWN_SEC;
    this.trialSelect.showCountdown(trial.name, this.countdownSecondsLeft);
  }

  // Every joined device's cancel wins over the timer (REQ-83 edge cases): it returns to Trial select, not the
  // Academy, and changes nobody's ready flag — only a second cancel, from the menu itself, does that (slice
  // 07's closeTrialSelect()). When the timer runs out, the picked Trial starts with every joined whelp, even
  // one whose device went away mid-countdown (menuPresses() reads a disconnected device as no presses).
  private updateCountdown(dtSec: number): void {
    const presses: CountdownPresses[] = this.players.map((p) => ({ cancel: menuPresses(this.actions.frame(p.device)).cancel }));
    const step = stepCountdown(this.countdownSecondsLeft, dtSec, presses);
    this.countdownSecondsLeft = step.secondsLeft;

    if (step.canceledDevice !== null) {
      this.phase = "trialSelect";
      this.countdownTrial = null;
      this.trialSelect.hideCountdown();
      this.trialSelect.render(this.trialSelectCursor);
      return;
    }
    if (step.due) {
      this.startTrial(this.countdownTrial!);
      return;
    }
    this.trialSelect.showCountdown(this.countdownTrial!.name, this.countdownSecondsLeft);
  }

  // Moves the group to the picked Trial, carrying the party as-is (REQ-81). Each whelp lands on a free tile near
  // the map's start tile (create(), the same placement a map with no dorms already uses). The restart builds every
  // monster afresh at full HP, so each run starts fresh (Academy and Trials 09).
  private startTrial(trial: TrialDef): void {
    this.scene.start("AcademyScene", { party: this.party, trial, completed: this.completed, seen: this.seen, shop: this.shop, session: this.session ?? undefined });
  }

  // Each goal's progress this frame (REQ-87), from which monsters and boss are down. Empty on a map that is not a Trial.
  private goals(): GoalProgress[] {
    if (!this.trial) {
      return [];
    }
    const defeats = trialDefeats(this.trial, this.creatureStates.map((c) => c.defeated));
    return goalProgress(this.trial.goals, defeats);
  }

  // Checked once a frame, after the frame's defeats are settled (REQ-87, REQ-98): updates the timer and goal lines,
  // then ends the Trial if every goal is met (complete) or every joined whelp is down at once (failed). A whelp
  // counts as down while its respawn timer runs, whether or not its device is connected; one whose timer ran out
  // this frame is back up, so it saves the run. Goals met in the same frame as a wipe complete the Trial. The last
  // monster and the boss falling in the same frame complete it once, that frame, since the phase leaves "trial" and
  // play stops under the results screen. True when the Trial ended, so the caller skips the rest.
  private checkTrialEnd(): boolean {
    if (!this.trial || !this.goalPanel) {
      return false;
    }
    const progress = this.goals();
    this.goalPanel.update(formatTrialTime(this.trialSeconds), progress);
    const outcome = trialOutcome(trialComplete(progress), groupWiped(this.players.map((p) => p.respawn !== null)));
    if (outcome === "complete") {
      this.completeTrial(this.trial);
      return true;
    }
    if (outcome === "failed") {
      this.failTrial(this.trial);
      return true;
    }
    return false;
  }

  // The Trial is complete (REQ-87, REQ-97): the results screen shows (Academy and Trials 12, REQ-90), and once it
  // is dismissed the group returns to its dorm rooms, keeping its progress, with the Trial in the completed set.
  // Each player gets the Trial's reward items now, the first time the group completes it (Academy and Trials 13,
  // REQ-91): into the bag, else their chest, else dropped. A repeat run gives none. The Trial's shop restock is added
  // on every completion (Shop 03, REQ-109), to the shop record the group takes home.
  private completeTrial(trial: TrialDef): void {
    this.completedOnReturn = markCompleted(this.completed, trial.id);
    const rewards = giveTrialRewards(this.party, trial.rewardItems, !this.completed.has(trial.id));
    const restocked = restockShop(this.shop, trial.shopRestock);
    // Per whelp, not per group: a character new to a Trial the group has done still earns its goals (Skill tree 01).
    const points = earnTrialGoals(this.party, trial);
    this.showResults(trial, "complete", rewards, restocked, points);
  }

  // The Trial failed (REQ-98): every whelp is down. The failure screen shows (Academy and Trials 12, REQ-92), and once
  // it is dismissed the group returns to its dorm rooms, all at full HP. The Trial is not marked completed. XP and
  // items earned in the run are kept, since they live on the party.
  private failTrial(trial: TrialDef): void {
    this.completedOnReturn = this.completed;
    this.showResults(trial, "failed");
  }

  // Opens the results or failure screen with the run's time and each player's XP gained (REQ-90, REQ-92). Play stops
  // from this frame: update() returns before anything moves while the phase is "results" or "failed".
  private showResults(trial: TrialDef, outcome: TrialOutcome, rewards: RewardGrant[][] = [], shopRestocked = false, points: readonly number[] = []): void {
    this.phase = outcome === "complete" ? "results" : "failed";
    // update() skips the HUD on the frame the Trial ends, and play stays frozen after it, so draw the strips once
    // here: they show under the screen with this frame's final HP and XP, not the frame before's.
    this.updateHud();
    this.results.open(runSummary(trial.name, outcome, this.trialSeconds, this.runXp, rewards, shopRestocked, points), outcome === "complete");
  }

  // Any joined device's confirm press dismisses the screen and sends the group home (REQ-93). A press, not a held
  // button, so a confirm held down from the fight does not dismiss it the frame it opens; an unplugged device reads
  // as no press, so the others can still dismiss it (edge cases).
  private updateResults(): void {
    const confirms = this.players.map((p) => menuPresses(this.actions.frame(p.device)).confirm);
    if (resultsDismissedBy(confirms) !== null) {
      this.returnToAcademy(this.completedOnReturn);
    }
  }

  // Sends the group back to its dorm rooms with its progress (REQ-87, REQ-98). A whelp that is down comes back at
  // full HP, as a respawn would give it. Loot still lying on the map is lost with the scene.
  private returnToAcademy(completed: ReadonlySet<string>): void {
    for (const p of this.players) {
      if (p.respawn !== null) {
        restoreFullHp(p.whelp.stats);
      }
    }
    // The save point (Persistence 02, REQ-PER-6): back in the Academy from a Trial, completed or failed, the group's state is kept.
    this.saveGroup(completed);
    this.scene.start("AcademyScene", { party: this.party, map: ACADEMY, completed, seen: this.seen, shop: this.shop, session: this.session ?? undefined });
  }

  // Saves the group's state to its session, making the session on the first save (REQ-PER-6). The write finishes after the scene has
  // moved on, and a save that could not be kept leaves a message for the next screen to show. The game goes on either way.
  private saveGroup(completed: ReadonlySet<string>): void {
    this.session ??= newSessionInfo(Date.now(), Math.random());
    // A whelp that is down is saved at full HP, as the return to the Academy gives it back.
    const members = this.party.map((m, i) => (this.players[i]?.respawn !== null && this.players[i] ? { ...m, stats: { ...m.stats, hp: maxHpTotal(m.stats) } } : m));
    const record = buildSession(this.session, Date.now(), members, completed, this.seen, this.shop);
    const store = gameStore();
    // Saves run one after another, so a slow save never lands over a newer one, and what went wrong is told together.
    saveQueue = saveQueue.then(async () => {
      const problems: string[] = [];
      const result = await saveSessionTo(store, record);
      if (!result.ok) {
        problems.push(result.message);
      }
      // Each seat that plays a character saves its whelp back to it (Persistence 04, REQ-PER-15), over the stored record, so the latest save wins.
      const failed = await saveMembersBack(store, members);
      if (failed) {
        problems.push(failed);
      }
      if (problems.length > 0) {
        setSaveNotice(problems.join(" "));
      }
    }).catch(() => setSaveNotice("Could not save. The game goes on."));
  }

  // Shows a waiting message about saving for a few seconds.
  private showSaveNotice(dtSec: number): void {
    const message = takeSaveNotice();
    if (message) {
      this.noticeText.setText(message).setVisible(true);
      this.noticeSec = 6;
    }
    if (this.noticeSec > 0) {
      this.noticeSec -= dtSec;
      this.noticeText.setVisible(this.noticeSec > 0);
    }
  }

  // Each joined whelp moves, aims, swings and uses a fixture from its own device (REQ-30). A device that is not
  // connected leaves its whelp where it is (REQ-37). A whelp that is down does nothing until it respawns
  // (REQ-35). The hits of the frame are credited once all whelps have acted (REQ-32).
  private movePlayers(dtSec: number): void {
    for (const p of this.players) {
      if (p.respawn !== null) {
        continue;
      }
      // The whelp's effects step first (Status effects 02, REQ-118): poison takes HP, ignoring Defence, freeze slows it,
      // and while stalled it neither moves nor attacks. A whelp that poison brings to 0 goes down in settleDefeats.
      const fx = stepEffects(p.effects, dtSec);
      p.effects = fx.effects;
      if (fx.poisonDamage > 0) {
        takeDamage(p.whelp.stats, fx.poisonDamage);
      }
      const frame = this.actions.frame(p.device);
      if (!frame) {
        // An unplugged joystick leaves its whelp in place (REQ-37), and ends any charge it had (Clan skills 01, REQ-141).
        p.skill = interruptSkill(p.skill);
        p.charge.hide();
        p.whelp.stand();
        continue;
      }
      // The skill's charge steps first: a whelp that charges or has a ready skill is rooted this frame (Clan skills 01, REQ-136, REQ-138).
      // A stalled whelp, and any whelp on a safe map, cannot charge, and a charge in progress ends with no cooldown (REQ-141, REQ-143).
      const skillUsed = this.stepPlayerSkill(p, frame, dtSec, !fx.stalled);
      const rooted = isCharging(p.skill);
      if (!fx.stalled && !rooted) {
        p.whelp.move(frame.move, dtSec, this.whelpBlocked, fx.speedFactor);
      } else {
        p.whelp.stand();
      }
      // One aim for every device: a manual aim (a stick, a drag on ATTACK, or the mouse while it is in use), else the nearest creature
      // in reach, else the way the whelp moves (shared-one-button-combat REQ-1). While a skill charges the move input steers instead,
      // and the auto-turn is off (REQ-139).
      const reach = rangePx(whelpTotals(p.whelp.stats, p.whelp.inventory, p.clan).range);
      const manual = frame.stickAim ?? (frame.pointer ? mouseAimDir(p.whelp.position, frame.pointer) : null);
      // The frame the skill is used still steers, so it goes where the marker pointed and not to a close creature.
      p.aim = rooted || skillUsed
        ? steerAim(p.aim, manual, frame.move)
        : stepAutoAim(p.aim, manual, nearestCreatureDir(p.whelp.position, this.creatureStates, reach), frame.move, aimSettings.get(aimKind(p.device, this.actions.padId(p.device))));
      if (skillUsed && p.skillDef && !this.useSkill(p, p.skillDef)) {
        // A use that did nothing starts no cooldown (Raise Dead 03, REQ-179). The charge was still spent.
        p.skill = refundCooldown(p.skill);
      }
      this.showSkillCharge(p);
      // A stalled or charging whelp cannot swing, but its weapon cooldown still runs down (REQ-138).
      this.swing(p, frame, dtSec, fx.stalled || rooted);
      this.useFixture(p, frame);
    }
  }

  // Steps one whelp's skill charge for this frame and returns true on the frame it is used (Clan skills 01, REQ-136 to REQ-141, REQ-143).
  // A whelp with an empty skill slot does nothing.
  private stepPlayerSkill(p: Player, frame: DeviceFrame, dtSec: number, notStalled: boolean): boolean {
    if (!p.skillDef) {
      return false;
    }
    const step = stepSkill(p.skill, dtSec, frame.down.has("skill"), clanSkillDef(p.clan, p.skillDef), notStalled && !this.map.safe);
    p.skill = step.skill;
    return step.used;
  }

  // Draws the charge meter and aim marker while the skill charges, and hides them otherwise (REQ-142).
  private showSkillCharge(p: Player): void {
    if (!p.skillDef || !isCharging(p.skill)) {
      p.charge.hide();
      return;
    }
    p.charge.show(
      p.whelp.position,
      p.aim.dir,
      chargeFraction(p.skill, p.skillDef),
      p.skill.phase === "ready",
      rangePx(skillMarkerTiles(p.skillDef)),
      rangePx(skillRingTiles(p.skillDef)),
    );
  }

  // Ends every whelp's charge when play freezes under a menu, a page or a phase (REQ-141). The cooldown that was running is kept, and
  // the button must be let go before the next charge.
  private interruptSkills(): void {
    for (const p of this.players) {
      p.skill = interruptSkill(p.skill);
      p.charge.hide();
    }
  }

  // Uses the whelp's skill along its aim. A sweep hits at once (REQ-144) and a burst skill throws a ball (Clan skills 02, REQ-150).
  // Returns false when the use did nothing at all, which Raise Dead and Summon can do (Raise Dead 03, REQ-179; Mystic and Summoner clans 02, REQ-MS-10).
  private useSkill(p: Player, skill: SkillDef): boolean {
    if (skill.kind === "sweep") {
      this.useSweep(p, skill);
    } else if (skill.kind === "projectile-burst") {
      this.throwFireball(p, skill);
    } else if (skill.kind === "bolt") {
      this.strikeBolt(p, skill);
    } else if (skill.kind === "raise") {
      return this.raiseDead(p, skill);
    } else if (skill.kind === "summon") {
      return this.summon(p, skill);
    } else if (skill.kind === "support") {
      return this.useSupport(p, skill);
    } else {
      // A new skill kind must be handled above: this fails to compile until it is.
      const unhandled: never = skill;
      throw new Error(`Unhandled skill kind ${String((unhandled as { kind?: unknown }).kind)}`);
    }
    return true;
  }

  // A sweep hits every living creature in its arc for the Attack total times the multiplier, rolling the weapon's effect and the
  // clan's effects as a normal hit, and credits the whelp for kills. The arc is drawn at the skill's reach, so it shows how far it
  // goes, hit or miss. Whatever the weapon, melee or ranged.
  private useSweep(p: Player, skill: SkillDef & { kind: "sweep" }): void {
    const totals = whelpTotals(p.whelp.stats, p.whelp.inventory, p.clan);
    const weapon = equippedWeapon(p.whelp.inventory);
    const reach = rangePx(skill.reachTiles);
    const dir = p.aim.dir;
    const reachEnd = { x: p.whelp.position.x + dir.x * reach, y: p.whelp.position.y + dir.y * reach };
    this.swingArc(p.whelp.position, reachEnd, reach, (skill.halfAngleDeg * Math.PI) / 180);
    const damage = skillDamage(totals.attack, skill.multiplier);
    for (const target of sweepTargets(p.whelp.position, dir, this.creatureStates, reach, skill.halfAngleDeg)) {
      this.hitCreature(target, damage, skill.source ?? "physical", p.whelp);
      this.creatures[target].flash();
      this.frameHits.push({ creature: target, by: p.whelp });
      this.applyHitEffects(target, [weapon.effect, ...clanHitEffects(p.clan)], p.whelp);
    }
  }

  // Throws one fireball from the whelp along the aim (REQ-150). Its damage is set now, from the totals at the time.
  private throwFireball(p: Player, skill: SkillDef & { kind: "projectile-burst" }): void {
    const totals = whelpTotals(p.whelp.stats, p.whelp.inventory, p.clan);
    const state = createSkillProjectile(p.whelp.position, p.aim.dir, skill.speedPx, rangePx(skill.reachTiles));
    const shape = new Fireball(this);
    this.hudCamera.ignore(shape.objects);
    shape.show(state);
    this.fireballs.push({ state, shape, owner: p.whelp, damage: skillDamage(totals.attack, skill.multiplier), radiusPx: rangePx(skill.burstRadiusTiles) });
  }

  // Raise Dead (Raise Dead 03, REQ-176, REQ-178, REQ-179): the bodies in the ring ahead of the whelp rise as minions, nearest the centre
  // first, up to the most one use raises and up to the whelp's free places under its limit. A body that rises leaves the body list. A
  // use that raises nothing flashes the ring out and returns false, so it starts no cooldown.
  private raiseDead(p: Player, skill: SkillDef & { kind: "raise" }): boolean {
    const centre = raiseCentre(p.whelp.position, p.aim.dir, rangePx(skill.distanceTiles));
    const radiusPx = rangePx(skill.radiusTiles);
    const alive = this.minions.filter((m) => m.owner === p).length;
    // Only the bodies the whelp can see rise: a wall between them stops it, as it stops a minion's sight.
    const from = p.whelp.position;
    const rising = raisedBodies(centre, this.bodies.map((b) => b.state), radiusPx, skill.maxRaised, skill.minionLimit - alive, (at) => !segmentHitsBlockedTile(from, at, TILE_SIZE, this.blockedTiles));
    if (rising.length === 0) {
      this.burstRing(centre, radiusPx, NOTHING_RAISED_COLOR);
      return false;
    }
    for (const index of rising) {
      const body = this.bodies[index];
      const state = createMinion(body.state, skill.hpFraction, clanMinionLife(p.clan, skill.minionLifeSec));
      const view = new MinionView(this, state);
      this.hudCamera.ignore(view.objects);
      view.show(state);
      this.minions.push({ state, view, owner: p });
      body.view.destroy();
    }
    const raised = new Set(rising);
    this.bodies = this.bodies.filter((_, i) => !raised.has(i));
    return true;
  }

  // A support skill (Support magic 01, REQ-SUP-2 to REQ-SUP-5): acts on every living whelp in the ring ahead of the caster, the caster
  // included. Heal restores a share of maximum HP; Haste puts its effect on the whelp; either flashes the whelp. The ring is drawn in the skill's colour, or in grey when no one
  // changed, and then it returns false so the use starts no cooldown.
  private useSupport(p: Player, skill: SkillDef & { kind: "support" }): boolean {
    const centre = raiseCentre(p.whelp.position, p.aim.dir, rangePx(skill.distanceTiles));
    const radiusPx = rangePx(skill.radiusTiles);
    let changed = 0;
    for (const i of whelpsInRing(centre, this.whelps.map((w) => ({ position: w.position, up: w.stats.hp > 0 })), radiusPx)) {
      const w = this.whelps[i];
      if (skill.action.kind === "heal" && heal(w.stats, skill.action.fraction) > 0) {
        w.flash(skill.color);
        changed++;
      } else if (skill.action.kind === "haste") {
        // Haste hastes every living whelp in the ring, and a repeat restarts the timer (Support magic 02, REQ-SUP-9).
        const target = this.players.find((q) => q.whelp === w);
        if (target) {
          target.effects = applyEffect(target.effects, skill.action.effect);
          w.flash(skill.color);
          changed++;
        }
      }
    }
    this.burstRing(centre, radiusPx, changed > 0 ? skill.color : NOTHING_RAISED_COLOR);
    return changed > 0;
  }

  // Summon (Mystic and Summoner clans 02, REQ-MS-8, REQ-MS-10): calls a minion of a random listed type for each one it calls, up to the
  // whelp's free places under its limit (raised minions count too), each on the nearest free tile beside the whelp. A slime with no free tile is
  // not called. A use that calls nothing returns false, so it starts no cooldown.
  private summon(p: Player, skill: SkillDef & { kind: "summon" }): boolean {
    const alive = this.minions.filter((m) => m.owner === p).length;
    const types = skill.types.map((id) => findEnemyType(id));
    const called = summonedTypes(types, skill.count, skill.minionLimit - alive, Math.random);
    const taken = new Set(this.blockedTiles);
    for (const w of this.whelps) {
      if (w.stats.hp > 0) {
        const t = tileOf(w.position);
        taken.add(`${t.col},${t.row}`);
      }
    }
    for (const c of this.creatureStates) {
      if (!c.defeated) {
        const t = tileOf(c.position);
        taken.add(`${t.col},${t.row}`);
      }
    }
    for (const m of this.minions) {
      const t = tileOf(m.state.position);
      taken.add(`${t.col},${t.row}`);
    }
    let made = 0;
    for (const type of called) {
      let tile: TileCoord;
      try {
        tile = nearestOpenTile(tileOf(p.whelp.position), this.gridSize, taken);
      } catch (e) {
        // Only "no open tile" means there is no room; a bad map or tile is a bug to show.
        if (e instanceof Error && e.message.startsWith("No open tile")) {
          break;
        }
        throw e;
      }
      taken.add(`${tile.col},${tile.row}`);
      const state = createMinion({ type, position: centreOf(tile) }, skill.hpFraction, clanMinionLife(p.clan, skill.minionLifeSec));
      const view = new MinionView(this, state);
      this.hudCamera.ignore(view.objects);
      view.show(state);
      this.minions.push({ state, view, owner: p });
      made++;
    }
    return made > 0;
  }

  // Each minion moves, hits and counts its time down one frame (Raise Dead 03, REQ-181, REQ-182, REQ-184). A hit is credited to the whelp
  // that raised it, as if it had struck the blow, and goes through the creature's Defence as a whelp's does (REQ-183). Called after the
  // menu gate, so minions freeze while a menu is open, and before this frame's hits are credited. Creatures go for a minion as for a whelp (Undead take damage).
  private stepMinions(dtSec: number): void {
    const kept: LiveMinion[] = [];
    for (const live of this.minions) {
      // A whelp that is down has already cleared its minions in settleDefeats; this keeps the list true if that ever changes.
      if (live.owner.respawn !== null) {
        live.view.destroy();
        continue;
      }
      const step = stepMinion(live.state, live.owner.whelp.position, this.creatureStates, dtSec, this.creatureEnv);
      if (!step.state) {
        live.view.destroy();
        continue;
      }
      live.state = step.state;
      live.view.show(step.state);
      kept.push(live);
      if (step.hit >= 0) {
        // A minion's hit starts no reaction (Monster abilities 01, edge cases).
        this.hitCreature(step.hit, step.damage, "physical", null);
        this.creatures[step.hit].flash();
        this.frameHits.push({ creature: step.hit, by: live.owner.whelp });
      }
    }
    this.minions = kept;
  }

  // Removes a whelp's minions with no body when it goes down (Raise Dead 03, REQ-184).
  private clearMinionsOf(p: Player): void {
    this.minions = this.minions.filter((m) => {
      if (m.owner !== p) {
        return true;
      }
      m.view.destroy();
      return false;
    });
  }

  // A bolt strikes at once along the aim, to its reach or the first wall (Clan skills 03, REQ-158). Every living creature on the line takes
  // the Attack total times the multiplier, rounded down, and the skill's lightning effect through the normal path, so a resistance counts.
  // No weapon effect and no clan effect is rolled. Kills credit the whelp. A bolt with no length (a wall in the first tile) hits nothing.
  private strikeBolt(p: Player, skill: SkillDef & { kind: "bolt" }): void {
    const totals = whelpTotals(p.whelp.stats, p.whelp.inventory, p.clan);
    const from = p.whelp.position;
    const end = boltEnd(from, p.aim.dir, rangePx(skill.reachTiles), this.blockedTiles, mapSizePx(this.map));
    playBolt(this, from, end, this.hudCamera);
    const damage = skillDamage(totals.attack, skill.multiplier);
    for (const target of boltTargets(from, end, this.creatureStates, rangePx(skill.widthTiles))) {
      this.hitCreature(target, damage, "magic", p.whelp);
      this.creatures[target].flash();
      this.frameHits.push({ creature: target, by: p.whelp });
      this.applyHitEffects(target, [skill.effect], p.whelp);
    }
  }

  // Each fireball in flight moves one frame, by the projectile rules. When it ends (on a creature, a wall, the map edge or the end of
  // its reach) it bursts there (REQ-150, REQ-151). Called after the menu gate, so fireballs freeze while a menu is open.
  private stepFireballs(dtSec: number): void {
    const { width, height } = mapSizePx(this.map);
    const alive: LiveFireball[] = [];
    for (const live of this.fireballs) {
      const step = stepProjectile(live.state, dtSec, this.blockedTiles, this.creatureTargets(), width, height);
      if (step.state) {
        live.state = step.state;
        live.shape.show(step.state);
        alive.push(live);
        continue;
      }
      live.shape.destroy();
      this.burst(live, step.endAt);
    }
    this.fireballs = alive;
  }

  // The burst: the same damage to every living creature within the radius, no weapon or clan effect rolled, and credit to the thrower (REQ-151).
  private burst(live: LiveFireball, at: Vec2): void {
    this.burstRing(at, live.radiusPx);
    for (const target of burstTargets(at, this.creatureStates, live.radiusPx)) {
      this.hitCreature(target, live.damage, "magic", live.owner);
      this.creatures[target].flash();
      this.frameHits.push({ creature: target, by: live.owner });
    }
  }

  // The use action (Academy and Trials 04, REQ-78; extended by Academy and Trials 05, REQ-79): on a confirm
  // press, a whelp next to a fixture (any of the eight tiles around it) uses the nearest one, if it owns it.
  // Using a fixture that is not this whelp's own does nothing. A bed heals its owner to full HP and shows
  // "Rested" feedback, even already at full HP. A chest opens the chest page, and the shopkeeper the shop page (Shop 02,
  // REQ-104), unless a page is already open this frame: two whelps could otherwise both open one in the same frame's
  // player loop, and the first in the loop wins.
  private useFixture(p: Player, frame: DeviceFrame): void {
    if (!frame.pressed.has("confirm")) {
      return;
    }
    const fixture = nearestFixture(tileOf(p.whelp.position), this.fixtures);
    if (!fixture || !ownsFixture(p.owner, fixture)) {
      return;
    }
    if (fixture.kind === "bed") {
      restoreFullHp(p.whelp.stats);
      playRestedText(this, p.whelp.position, this.hudCamera);
    } else if (fixture.kind === "chest" && !this.pageOpen()) {
      this.openChest(p);
    } else if (fixture.kind === "shop" && !this.pageOpen()) {
      this.openShop(p);
    }
  }

  // Credits this frame's hits (REQ-32): each creature hit this frame is credited to the first whelp, in frame order, that hit it.
  // The creature's defeat, later this frame, pays that whelp.
  private creditFrameHits(): void {
    for (const [creature, whelp] of firstHitPerCreature(this.frameHits)) {
      this.hitBy[creature] = whelp;
    }
  }

  // The whelp's weapon decides what an attack does (PRD 14). A melee attack, the claw, hits the nearest living creature that is within
  // its reach and inside the aim cone (REQ-42, REQ-45). A ranged attack, the bow, fires one projectile along the aim (REQ-46).
  // The attack is decided first, so a creature's HP is down before the outcome is decided. A melee swing with no creature is a miss.
  // A safe map has no creatures and no loot, so the attack input does nothing on it (Academy and Trials 02, scope).
  private swing(p: Player, frame: DeviceFrame, dtSec: number, stalled = false): void {
    if (this.map.safe) {
      return;
    }
    const weapon = equippedWeapon(p.whelp.inventory);
    const swing = stepAttack(p.attack, dtSec, !stalled && frame.down.has("attack"), weapon.cooldownSec);
    p.attack = swing.attack;
    if (!swing.swung) {
      return;
    }
    if (weapon.kind === "ranged") {
      this.fireProjectile(p, weapon);
      return;
    }

    const totals = whelpTotals(p.whelp.stats, p.whelp.inventory, p.clan);
    const reach = rangePx(totals.range);
    const target = nearestInAim(p.whelp.position, p.aim.dir, this.creatureStates, reach);
    const reachEnd = {
      x: p.whelp.position.x + p.aim.dir.x * reach,
      y: p.whelp.position.y + p.aim.dir.y * reach,
    };
    this.swingArc(p.whelp.position, reachEnd, reach);
    if (target >= 0) {
      this.hitCreature(target, totals.attack, "physical", p.whelp);
      this.creatures[target].flash();
      this.frameHits.push({ creature: target, by: p.whelp });
      this.applyHitEffects(target, [weapon.effect, ...clanHitEffects(p.clan)], p.whelp);
    }
  }

  // Launches one projectile from the whelp along the aim (REQ-46). Its damage and reach are set now, from the totals at the time of the swing (PRD 17).
  private fireProjectile(p: Player, weapon: WeaponDef): void {
    const totals = whelpTotals(p.whelp.stats, p.whelp.inventory, p.clan);
    const state = createProjectile(p.whelp.position, p.aim.dir, weapon, totals.attack, rangePx(totals.range));
    const shape = new Projectile(this);
    shape.show(state);
    // Map-space object: the HUD camera must not draw it on the strip (see create).
    this.hudCamera.ignore(shape.objects);
    this.projectiles.push({ state, shape, owner: p.whelp, effect: weapon.effect, clanEffects: clanHitEffects(p.clan) });
  }

  // Each projectile in flight moves one frame. It is removed on a wall, on the first living creature it touches (that creature takes the
  // hit, and the whelp that fired it gets the credit), at the map edge, or at the end of its reach (REQ-46).
  // Called after the menu gate, so projectiles freeze while the pause menu is open (PRD 09).
  private stepProjectiles(dtSec: number): void {
    const { width, height } = mapSizePx(this.map);
    const alive: LiveProjectile[] = [];
    for (const live of this.projectiles) {
      const step = stepProjectile(live.state, dtSec, this.blockedTiles, this.creatureTargets(), width, height);
      if (step.hitIndex >= 0) {
        this.hitCreature(step.hitIndex, live.state.damage, "physical", live.owner);
        this.creatures[step.hitIndex].flash();
        this.frameHits.push({ creature: step.hitIndex, by: live.owner });
        this.applyHitEffects(step.hitIndex, [live.effect, ...live.clanEffects], live.owner);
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

  // A landed hit rolls each of its effects, the weapon's first and then the clan's (Status effects 01, REQ-110; Clans 02,
  // REQ-129), and applies those whose roll passes to the creature. The same kind already running starts again (REQ-114).
  // Two passes of one kind on the same hit apply it once, the first one listed. A poison remembers who applied it, for
  // the defeat's credit.
  private applyHitEffects(index: number, effects: readonly (EffectDef | undefined)[], by: Whelp): void {
    const applied = new Set<EffectDef["kind"]>();
    let landedAny = false;
    for (const effect of effects) {
      if (!effect || applied.has(effect.kind) || !rollsEffect(effect)) {
        continue;
      }
      const c = this.creatureStates[index];
      // The creature's armour resistance cuts the effect as it lands, or stops it (Status effects 03, REQ-121). One that
      // resistance stops did not land, so a later pass of the same kind on this hit still can.
      const landed = scaleEffect(effect, resistTo(resistances(enemyArmour(c.type)), effect.kind));
      if (!landed) {
        continue;
      }
      applied.add(effect.kind);
      this.creatureStates[index] = { ...c, effects: applyEffect(c.effects, landed) };
      if (landed.kind === "poison") {
        this.poisonedBy[index] = by;
      }
      landedAny = true;
    }
    // A new effect landing is one status hit, however many landed on this blow (Monster abilities 01, REQ-MA-2). A poison tick is
    // not. A creature that the landed effect stalls does not react, as REQ-MA-3 says of a stalled creature.
    if (landedAny) {
      this.react(index, "status", by);
    }
  }

  // A whelp's hit on a creature: the raw damage less the creature's armour Defence, never below zero (Status effects 03,
  // REQ-122), as an enemy's hits pass through a whelp's Defence.
  // The damage is cut by a guard (Monster abilities 01, REQ-MA-5). Then, with an attacker and a creature still standing, the
  // creature's reactive abilities answer the hit's source (REQ-MA-2, REQ-MA-3). A minion's hit has no attacker and no reaction.
  private hitCreature(index: number, raw: number, source: HitSource, attacker: Whelp | null): void {
    const c = this.creatureStates[index];
    damageCreature(c, guardedDamage(c, Math.max(0, raw - armourDefence(enemyArmour(c.type)))));
    if (attacker) {
      this.react(index, source, attacker);
    }
  }

  // Runs a creature's reactive abilities against the whelp that hit it, in table order (REQ-MA-7). A whelp that is down, or that
  // an earlier ability downed, is not hit.
  private react(index: number, source: HitSource, attacker: Whelp): void {
    const victim = this.players.find((p) => p.whelp === attacker);
    if (!victim) {
      return;
    }
    const up = (): boolean => victim.respawn === null && victim.whelp.stats.hp > 0;
    this.creatureStates[index] = reactTo(this.creatureStates[index], source, Math.random, up, (action) => {
      if (action.kind === "counteract") {
        this.hitWhelp(victim, action.raw, undefined);
      } else {
        this.effectOnWhelp(victim, action.effect);
      }
    });
  }

  // Puts loot on the map at a tile, for the whelp that earned it (PRD 16, REQ-64). It lies there until that whelp walks onto it.
  private dropLoot(owner: Whelp, tile: TileCoord, item: ItemDef, count: number): void {
    const shape = new GroundLoot(this, tile);
    // Map-space object: the HUD camera must not draw it on the strip (see create).
    this.hudCamera.ignore(shape.objects);
    this.groundLoot.push({ tile, item, count, owner, shape });
  }

  // A whelp that is up and stands on a drop takes it into its bag once a cell is free (REQ-64). Whatever still does not fit stays.
  // Only the whelp that earned the drop can take it. Runs each frame, after the whelps move.
  private pickUpLoot(): void {
    this.groundLoot = this.groundLoot.filter((drop) => {
      const owner = this.players.find((p) => p.whelp === drop.owner);
      if (!owner || owner.respawn !== null) {
        return true;
      }
      const here = tileOf(drop.owner.position);
      if (here.col !== drop.tile.col || here.row !== drop.tile.row) {
        return true;
      }
      const left = addItem(drop.owner.inventory, drop.item, drop.count);
      if (left === 0) {
        drop.shape.destroy();
        return false;
      }
      drop.count = left;
      return true;
    });
  }

  // Removes the projectiles a whelp fired, when it respawns (PRD 14: none linger after a respawn). Other whelps' shots keep flying (PRD 03).
  private clearProjectilesOf(whelp: Whelp): void {
    this.projectiles = this.projectiles.filter((live) => {
      if (live.owner !== whelp) {
        return true;
      }
      live.shape.destroy();
      return false;
    });
    // A fireball it threw is cleared with them, with no burst (Clan skills 02, REQ-153).
    this.fireballs = this.fireballs.filter((live) => {
      if (live.owner !== whelp) {
        return true;
      }
      live.shape.destroy();
      return false;
    });
  }

  // Each creature still alive at the start of the frame gets its turn, even if the swing just took it to 0 HP.
  // It goes for the nearest whelp that is up (PRD 06, PRD 07 edge cases; REQ-35: a downed whelp is not targeted).
  // With no whelp up, creatures hold still.
  // Each living creature's effects step first (Status effects 01), even with no whelp up: poison deals its damage, and
  // freeze and lightning set how the creature moves this frame. A tick that takes the creature to 0 HP is the killing
  // blow, so its poisoner gets the credit (edge cases); a hit this frame that already took it to 0 keeps it (REQ-32).
  // An armed creature (Status effects 02, REQ-117) attacks with its weapon instead of by contact.
  private stepCreatures(dtSec: number): void {
    // A whelp brought to 0 HP earlier this frame (e.g. by poison) goes down in settleDefeats, so it is no target already.
    const up = this.players.filter((p) => p.respawn === null && p.whelp.stats.hp > 0);
    const targets = up.map((p) => p.whelp);
    const positions = targets.map((w) => w.position);
    // A minion at 0 HP is no target: it crumbles at the end of the frame (Undead take damage, REQ-191, edge cases).
    const standing = this.minions.filter((m) => !minionDefeated(m.state));
    const minionTargets = standing.map((m) => ({ position: m.state.position, hp: m.state.hp }));
    this.creatureStates = this.creatureStates.map((before, i) => {
      if (before.defeated) {
        return before;
      }
      const fx = stepEffects(before.effects, dtSec);
      const c = { ...stepReactive(before, dtSec), effects: fx.effects };
      if (fx.poisonDamage > 0) {
        damageCreature(c, fx.poisonDamage);
        this.creatures[i].flash();
        const poisoner = this.poisonedBy[i];
        if (poisoner && before.hp > 0 && c.hp <= 0) {
          this.hitBy[i] = poisoner;
        }
      }
      const choice = chooseCreatureTarget(c.position, positions, minionTargets);
      if (!choice) {
        return c;
      }
      const victim: Player | LiveMinion = choice.kind === "whelp" ? up[choice.index] : standing[choice.index];
      const aim = "state" in victim ? victim.state.position : victim.whelp.position;
      const step = stepCreature(c, aim, dtSec, this.creatureEnv, fx, "state" in victim ? CREATURE_SIZE : undefined);
      const weapon = enemyWeapon(c.type);
      if (!weapon) {
        if (step.hit) {
          if ("state" in victim) {
            this.hitMinion(victim, c.type.contactDamage);
          } else {
            // The whelp's Defence total includes its armour (Status effects 03, REQ-120).
            const defence = whelpTotals(victim.whelp.stats, victim.whelp.inventory).defence;
            takeDamage(victim.whelp.stats, contactDamageTaken(c.type.contactDamage, defence));
          }
        }
        return step.state;
      }
      const attack = enemyAttack(step.state, aim, weapon, dtSec, this.blockedTiles, fx.stalled);
      const state = { ...step.state, attackCooldownSec: attack.attackCooldownSec };
      if (attack.attacked) {
        this.enemyStrike(state, victim, weapon);
      }
      return state;
    });
  }

  // An armed creature's swing or shot at its target, a whelp or a minion (Status effects 02, REQ-117; Undead take damage, REQ-194). A
  // melee weapon hits at once, drawn with the swing arc; a ranged one fires a projectile at the target's position. A minion takes the
  // raw hit and no effect.
  private enemyStrike(c: CreatureState, victim: Player | LiveMinion, weapon: WeaponDef): void {
    const raw = enemyHitDamage(c.type, weapon);
    const reach = rangePx(weapon.range);
    const at = "state" in victim ? victim.state.position : victim.whelp.position;
    if (weapon.kind === "melee") {
      this.swingArc(c.position, at, reach);
      if ("state" in victim) {
        this.hitMinion(victim, raw);
      } else {
        this.hitWhelp(victim, raw, weapon.effect);
      }
      return;
    }
    const to = { x: at.x - c.position.x, y: at.y - c.position.y };
    const dist = Math.hypot(to.x, to.y) || 1;
    const state = createProjectile(c.position, { x: to.x / dist, y: to.y / dist }, weapon, raw, reach, "enemy");
    const shape = new Projectile(this);
    shape.show(state);
    this.hudCamera.ignore(shape.objects);
    this.enemyProjectiles.push({ state, shape, effect: weapon.effect });
  }

  // An enemy hit on a minion (Undead take damage, REQ-193, REQ-194, REQ-196): the raw damage off its HP, with a flash. It crumbles in settleDefeats.
  private hitMinion(target: LiveMinion, raw: number): void {
    target.state = damageMinion(target.state, raw);
    target.view.flash();
  }

  // An enemy hit on a whelp (REQ-117, REQ-118): the raw damage less its Defence, then the weapon's effect if its roll passes.
  private hitWhelp(target: Player, raw: number, effect: EffectDef | undefined): void {
    // Its Defence total includes its armour, and its resistances cut the effect as it lands (Status effects 03, REQ-120, REQ-121).
    const totals = whelpTotals(target.whelp.stats, target.whelp.inventory, target.clan);
    takeDamage(target.whelp.stats, enemyDamageTaken(raw, totals.defence));
    if (effect && rollsEffect(effect)) {
      this.effectOnWhelp(target, effect);
    }
  }

  // An enemy effect landing on a whelp, cut by its resistances, or not at all (Status effects 03, REQ-121; Monster abilities 01, REQ-MA-6).
  private effectOnWhelp(target: Player, effect: EffectDef): void {
    const totals = whelpTotals(target.whelp.stats, target.whelp.inventory, target.clan);
    const landed = scaleEffect(effect, resistTo(totals.resist, effect.kind));
    if (landed) {
      target.effects = applyEffect(target.effects, landed);
    }
  }

  // Each enemy projectile moves one frame. It stops at a wall, at the first whelp that is up or minion (which takes the hit), at the map
  // edge or at the end of its reach. It never hits a creature. Past the pause gate, so menus freeze it.
  private stepEnemyProjectiles(dtSec: number): void {
    const { width, height } = mapSizePx(this.map);
    // A whelp at 0 HP that has not gone down yet this frame is passed over too, so the shot flies on (edge cases).
    // A minion is touched at creature size and is passed over at 0 HP (Undead take damage, REQ-195). Whelps come first, so one wins a tie.
    const targets = [
      ...this.players.map((p) => ({ position: p.whelp.position, defeated: p.respawn !== null || p.whelp.stats.hp <= 0 })),
      ...this.minions.map((m) => ({ position: m.state.position, defeated: minionDefeated(m.state), touchPx: CREATURE_TOUCH_PX })),
    ];
    const alive: EnemyProjectile[] = [];
    for (const live of this.enemyProjectiles) {
      const step = stepProjectile(live.state, dtSec, this.blockedTiles, targets, width, height);
      if (step.hitIndex >= this.players.length) {
        this.hitMinion(this.minions[step.hitIndex - this.players.length], live.state.damage);
      } else if (step.hitIndex >= 0) {
        this.hitWhelp(this.players[step.hitIndex], live.state.damage, live.effect);
      }
      if (step.state) {
        live.state = step.state;
        live.shape.show(step.state);
        alive.push(live);
      } else {
        live.shape.destroy();
      }
    }
    this.enemyProjectiles = alive;
  }

  // A whelp at 0 HP falls and is off the map until its timer runs out (REQ-35). The shared creatures keep their HP, so one whelp
  // falling does not undo the others' fights. Each creature defeated this frame pays its reward once, to the whelp that landed
  // the killing blow (REQ-23, REQ-26, REQ-32).
  private settleDefeats(dtSec: number): void {
    for (const p of this.players) {
      if (p.respawn === null && p.whelp.stats.hp <= 0) {
        p.respawn = WHELP_RESPAWN_SEC;
        p.attack = createAttackState();
        // Its minions crumble with it (Raise Dead 03, REQ-184).
        this.clearMinionsOf(p);
        // A downed whelp's charge ends with no cooldown started, and a running cooldown is kept, so dying is no free reset (REQ-141).
        p.skill = interruptSkill(p.skill);
        p.charge.hide();
        p.whelp.setDown(true);
        // A down whelp carries no effects, so it respawns clean (Status effects 02, edge cases).
        p.effects = NO_EFFECTS;
      }
    }

    // A minion at 0 HP crumbles after the frame's hits, with no body, no score and no part in a whelp going down (REQ-196, REQ-198, REQ-200).
    this.minions = this.minions.filter((m) => {
      if (!minionDefeated(m.state)) {
        return true;
      }
      m.view.destroy();
      return false;
    });

    this.creatureStates.forEach((c, i) => {
      // Granted once, on the frame the creature is defeated. The defeated check keeps the reward from being paid again (REQ-23).
      if (!c.defeated && c.hp <= 0) {
        // The creature leaves a body where it fell, whatever dealt the blow. It is made before the defeat is recorded, so it is made once
        // (Raise Dead 01, REQ-162), and it never joins the creature list (REQ-167).
        this.leaveBody(bodyOnDefeat(c));
        c.defeated = true;
        // In a Trial a defeated monster stays down (REQ-86), so it gets no return timer.
        this.creatureRespawn[i] = this.trial ? null : randomRespawnSec(CREATURE_RESPAWN_MIN_SEC, CREATURE_RESPAWN_MAX_SEC, Math.random());
        // The group has now seen this type, whoever landed the blow (PRD 12b, REQ-101). Already seen, nothing changes.
        this.seen = markSeen(this.seen, c.type.id);
        const killer = this.hitBy[i];
        if (killer) {
          // Counted toward the killer's XP for this run, shown on the results screen (Academy and Trials 12, REQ-90).
          const killerIndex = this.whelps.indexOf(killer);
          const levelBefore = killer.stats.level;
          grantRunXp(this.runXp, killerIndex, killer.stats, XP_PER_DEFEAT);
          // A level that reaches a new stage shows its name on that whelp's strip (Growth stages, REQ-6).
          const notice = stageNotice(levelBefore, killer.stats.level);
          if (notice) {
            this.hudStrips[killerIndex]?.showNotice(notice);
          }
          // Loot goes into the killer's bag. What does not fit stays on the map where the creature fell (REQ-64).
          const left = addItem(killer.inventory, LOOT_ITEM, LOOT_PER_DEFEAT);
          if (left > 0) {
            this.dropLoot(killer, tileOf(c.position), LOOT_ITEM, left);
          }
        }
      }
    });

    for (const p of this.players) {
      if (p.respawn === null) {
        continue;
      }
      const tick = tickRespawn(p.respawn, dtSec);
      p.respawn = tick.timer;
      if (tick.due) {
        this.respawnWhelp(p);
      }
    }
  }

  // Puts a new body on the map, drawn below the creatures and ignored by the HUD camera (REQ-164).
  private leaveBody(body: Body | null): void {
    if (!body) {
      return;
    }
    const view = new BodyView(this, body);
    this.hudCamera.ignore(view.objects);
    view.show(body);
    this.bodies.push({ state: body, view });
  }

  // Counts every body's time down, redraws its fade and removes those whose time has run out (REQ-163, REQ-164). Called after the
  // menu gate, so the time stands still while a menu, the Trial select, the countdown or a results screen holds play still (REQ-165).
  private stepBodyTimes(dtSec: number): void {
    const survivors: LiveBody[] = [];
    for (const live of this.bodies) {
      const [after] = stepBodies([live.state], dtSec);
      if (after) {
        live.state = after;
        live.view.show(after);
        survivors.push(live);
      } else {
        live.view.destroy();
      }
    }
    this.bodies = survivors;
  }

  // A defeated creature returns at full HP on a random open tile once its random delay runs out (same-screen-multiplayer-03).
  // It waits while an up whelp is touching that tile, so it does not hit a whelp the moment it appears.
  private respawnCreatures(dtSec: number): void {
    this.creatureRespawn.forEach((timer, i) => {
      if (timer === null) {
        return;
      }
      const tick = tickRespawn(timer, dtSec);
      this.creatureRespawn[i] = tick.timer;
      if (!tick.due) {
        return;
      }
      const spot = this.pickTarget();
      if (this.players.some((p) => p.respawn === null && isInContact(spot, p.whelp.position, undefined, hitboxOf(this.creatureStates[i].type)))) {
        return;
      }
      this.creatureStates[i] = createCreatureState(spot, this.creatureStates[i].type, this.pickTarget);
      this.creatureRespawn[i] = null;
      this.hitBy[i] = undefined;
      this.poisonedBy[i] = undefined;
    });
  }

  // The creatures as a whelp's shot sees them: each is touched at its own hitbox, a bigger one for a type with big art.
  private creatureTargets(): ProjectileTarget[] {
    return this.creatureStates.map((c) => ({ position: c.position, defeated: c.defeated, touchPx: hitboxOf(c.type) / 2 + PROJECTILE_RADIUS_PX }));
  }

  // Puts a downed whelp back at the gate, or the nearest free tile to it, at full HP, and lets it play again (REQ-35, PRD 07).
  // In a Trial, the start tile stands in for the gate (Academy and Trials 09, REQ-88); a map with no gate uses its start tile too.
  // If a living creature is touching that spot, the whelp waits (its timer stays at zero) until the spot is clear, so it is not hit the moment it appears.
  // The wait only applies while another whelp is up: with every whelp down, creatures hold still, so a creature on the spot would never move away.
  private respawnWhelp(p: Player): void {
    const gate = this.trial ? this.map.start : (this.map.respawn ?? this.map.start);
    const tile = this.freeTileNear(gate, p.whelp);
    const spot = centreOf(tile);
    const someoneUp = this.players.some((q) => q.respawn === null);
    if (someoneUp && this.creatureStates.some((c) => !c.defeated && isInContact(spot, c.position, hitboxOf(c.type)))) {
      return;
    }
    p.whelp.respawnAt(spot);
    restoreFullHp(p.whelp.stats);
    this.clearProjectilesOf(p.whelp);
    p.respawn = null;
    p.skill = interruptSkill(p.skill);
    p.whelp.setDown(false);
    p.effects = NO_EFFECTS;
  }

  // The open tile nearest `from` that no other whelp holds (REQ-28, edge cases). Pass `exclude` to ignore that whelp.
  // A downed whelp is off the map, so it holds no tile.
  private freeTileNear(from: TileCoord, exclude?: Whelp): TileCoord {
    const others = this.whelps.filter((w) => w !== exclude && w.stats.hp > 0).map((w) => tileOf(w.position));
    return gateSpawnTile(from, this.gridSize, this.blockedTiles, others);
  }

  // Snapshots for the joiners (Network play 04a). While the host has joiners, the world goes to all of them in one message every SNAPSHOT_SEND_MS, whether or
  // not a page is open and whether or not anything moved. A game with no joiners builds nothing.
  private sendSnapshot(deltaMs: number): void {
    this.snapClockMs += deltaMs;
    const client = activeClient();
    if (!client || client.state.phase !== "hosting" || client.state.joiners.length === 0) {
      this.netEvents.take();
      this.snapClockMs = 0;
      return;
    }
    if (this.snapClockMs < SNAPSHOT_SEND_MS) {
      return;
    }
    this.snapClockMs = 0;
    // The events are forgotten only once the snapshot that carries them has gone, so a send that did not happen loses none.
    const next = this.snapTick + 1;
    if (client.sendToAll(snapshotMessage(fitSnapshot(buildSnapshot(this.worldView(), next, this.netEvents.peek()))))) {
      this.snapTick = next;
      hostSnapshots.tick = next;
      this.netEvents.take();
    }
  }

  // The world as plain values, for the snapshot. Reads the game and writes nothing.
  private worldView(): WorldView {
    const defeats = this.trial ? trialDefeats(this.trial, this.creatureStates.map((c) => c.defeated)) : null;
    return {
      map: this.map.name,
      phase: this.phase,
      trial: this.trial && defeats ? { id: this.trial.id, sec: this.trialSeconds, defeated: defeats.monsters.filter(Boolean).length, boss: defeats.boss } : null,
      whelps: this.players.map((p, i) => {
        const member = this.party[p.owner];
        const look = p.whelp.lookState();
        return {
          seat: i,
          x: p.whelp.position.x,
          y: p.whelp.position.y,
          aimX: p.aim.dir.x,
          aimY: p.aim.dir.y,
          face: look.face,
          frame: look.frame,
          down: p.respawn !== null,
          clan: p.clan.id,
          color: member.color,
          sex: member.sex,
          worn: GEAR_LAYER_ORDER.map((slot) => p.whelp.inventory.equipped[slot]?.id ?? null),
          hp: p.whelp.stats.hp,
          maxHp: p.whelp.stats.maxHp,
          xp: p.whelp.stats.xp,
          level: p.whelp.stats.level,
          unspent: p.whelp.stats.unspentPoints,
          gold: member.gold,
          fx: effectBits(p.effects),
          cooldown: p.skill.cooldownSec,
          charge: p.skillDef && isCharging(p.skill) ? chargeFraction(p.skill, p.skillDef) : 0,
          ready: this.readyFlags[i] ?? false,
        };
      }),
      creatures: this.creatureStates.map((c, i) => ({ i, type: c.type.id, x: c.position.x, y: c.position.y, hp: c.hp, fx: effectBits(c.effects), engaged: c.mode === "engage", defeated: c.defeated })),
      minions: this.minions.map((m) => ({ type: m.state.type.id, x: m.state.position.x, y: m.state.position.y, hp: m.state.hp, maxHp: m.state.maxHp, leftSec: m.state.leftSec })),
      bodies: this.bodies.map((b) => ({ type: b.state.type.id, x: b.state.position.x, y: b.state.position.y, leftSec: b.state.leftSec })),
      shots: [
        ...this.projectiles.map((s) => ({ kind: SHOT_WHELP, x: s.state.position.x, y: s.state.position.y, dx: s.state.dir.x, dy: s.state.dir.y })),
        ...this.enemyProjectiles.map((s) => ({ kind: SHOT_ENEMY, x: s.state.position.x, y: s.state.position.y, dx: s.state.dir.x, dy: s.state.dir.y })),
        ...this.fireballs.map((s) => ({ kind: SHOT_FIREBALL, x: s.state.position.x, y: s.state.position.y, dx: s.state.dir.x, dy: s.state.dir.y })),
      ],
      drops: this.groundLoot.map((d) => ({ col: d.tile.col, row: d.tile.row, item: d.item.id, count: d.count, owner: this.whelps.indexOf(d.owner) })),
      notice: this.noticeSec > 0 ? this.noticeText.text : null,
    };
  }

  // A swing arc, shown and noted for the snapshot's events.
  private swingArc(from: Vec2, to: Vec2, reachPx: number, halfAngleRad?: number): void {
    playSwingArc(this, from, to, reachPx, this.hudCamera, halfAngleRad);
    this.netEvents.add(EVENT_SWING, from.x, from.y, to.x, to.y, reachPx, halfAngleRad === undefined ? 0 : (halfAngleRad * 180) / Math.PI);
  }

  // A burst ring, shown and noted for the snapshot's events. A colour of -1 is the usual ring colour.
  private burstRing(at: Vec2, radiusPx: number, color?: number): void {
    playBurstRing(this, at, radiusPx, this.hudCamera, color);
    this.netEvents.add(EVENT_BURST, at.x, at.y, radiusPx, color ?? -1);
  }

  // Makes a whelp on a tile, showing a party member's stats and inventory, with its own HUD strip (REQ-34, REQ-94).
  // Its sprite is kept off the HUD camera, which draws only the strips. The strip's slot number is its place in
  // join order (the lobby lists joined devices in that same order).
  private addWhelp(tile: TileCoord, member: PartyMember): Whelp {
    // The body and markings take the member's clan colours, and the outline its join colour (Clans 01, REQ-126). The
    // strip's portrait keeps the join colour (same-screen-multiplayer-04), so players stay told apart.
    const clan = findClan(member.clan);
    const colors = { body: clan.color, marking: clan.marking, outline: member.color };
    const whelp = new Whelp(this, tile, colors, member.stats, member.inventory, member.chest, this.gridSize, member.sex);
    const strip = new HudStrip(this, this.whelps.length + 1, member.color);
    whelp.onFlash = (color) => this.netEvents.add(EVENT_FLASH_WHELP, this.whelps.indexOf(whelp), color);
    this.whelps.push(whelp);
    this.hudStrips.push(strip);
    this.hudCamera.ignore([whelp.sprite, whelp.glow]);
    this.cameras.main.ignore(strip.objects);
    this.layoutHud(this.scale.width, this.scale.height);
    return whelp;
  }

  // Every creature at its spawn, at full HP, roaming. In a Trial the boss, if any, spawns with the monsters.
  private freshCreatureStates(): CreatureState[] {
    this.hitBy = [];
    this.poisonedBy = [];
    const spawns = this.trial?.boss ? [...this.map.creatureSpawns, this.trial.boss] : this.map.creatureSpawns;
    return spawns.map((spawn) => createCreatureState(creatureSpawnPixels(spawn), findEnemyType(spawn.type), this.pickTarget));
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
    const centre = sharedCentre(living, mapSizePx(this.map), view);
    cam.centerOn(centre.x, centre.y);
  }

  // Each joined whelp's strip shows that whelp's own values (REQ-34), and whether it stands in the ready
  // area (Academy and Trials 06, REQ-80), with the re-enter rule applied (Academy and Trials 07, REQ-82),
  // computed once a frame by computeReady().
  private updateHud(): void {
    // The touch SKILL button dims while its skill cools down, and is restored the frame it is ready (Clan skills 01, REQ-135).
    const touchPlayer = this.players.find((p) => p.device === TOUCH_DEVICE && p.skillDef);
    if (touchPlayer) {
      touchControls()?.setCooling("skill", touchPlayer.skill.cooldownSec > 0);
    }
    this.hudStrips.forEach((strip, i) => {
      // A whelp that has grown into a new stage is drawn in its new look (Growth stages, REQ-11).
      this.whelps[i].syncLook();
      strip.update(this.whelps[i].stats, this.readyFlags[i] ?? false, this.players[i]?.effects, this.players[i]?.skill.cooldownSec ?? 0);
    });
  }

  // Sizes the map area above the strip, then the strips in the band below it, for the current screen size.
  private layout(width: number, height: number): void {
    const strip = stripHeight(height);
    this.fitCamera(width, height - strip);
    this.hudCamera.setViewport(0, 0, width, height);
    this.layoutHud(width, height);
    this.menu.layout(width, height);
    this.chest.layout(width, height);
    this.shopPage.layout(width, height);
    this.trialSelect.layout(width, height);
    this.results.layout(width, height);
    if (this.goalPanel) {
      this.goalPanel.layout(width, height);
      this.goalPanel.update(formatTrialTime(this.trialSeconds), this.goals());
    }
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
    const { width, height } = mapSizePx(this.map);

    g.fillStyle(GROUND_COLOR, 1);
    g.fillRect(0, 0, width, height);

    // Each dorm room's floor gets a tint in its owner's join colour, and the front door a marker colour:
    // placeholder floor colours standing in for real Academy art (Academy and Trials 03, scope).
    for (const dorm of this.map.dorms ?? []) {
      g.fillStyle(WHELP_COLORS[dorm.owner % WHELP_COLORS.length], 0.25);
      for (const tile of dorm.tiles) {
        g.fillRect(tile.col * TILE_SIZE, tile.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
    g.fillStyle(DOOR_COLOR, 0.6);
    for (const tile of this.map.frontDoor ?? []) {
      g.fillRect(tile.col * TILE_SIZE, tile.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    g.fillStyle(READY_AREA_COLOR, 0.35);
    for (const tile of this.map.readyArea ?? []) {
      g.fillRect(tile.col * TILE_SIZE, tile.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }

    // Grid lines are 1px filled rects on whole-pixel positions so they stay sharp.
    g.fillStyle(GRID_COLOR, 1);
    for (let col = 1; col < this.map.cols; col++) {
      g.fillRect(col * TILE_SIZE, 0, 1, height);
    }
    for (let row = 1; row < this.map.rows; row++) {
      g.fillRect(0, row * TILE_SIZE, width, 1);
    }

    g.fillStyle(BOUNDARY_COLOR, 1);
    g.fillRect(0, 0, width, MAP_BORDER_PX);
    g.fillRect(0, height - MAP_BORDER_PX, width, MAP_BORDER_PX);
    g.fillRect(0, 0, MAP_BORDER_PX, height);
    g.fillRect(width - MAP_BORDER_PX, 0, MAP_BORDER_PX, height);
    return g;
  }

  // The map camera covers the given area only (the screen above the strip). Its zoom is set by followWhelps.
  private fitCamera(width: number, height: number): void {
    const cam = this.cameras.main;
    cam.setViewport(0, 0, width, height);
  }
}

function newPlayer(owner: number, member: PartyMember, whelp: Whelp, charge: SkillCharge): Player {
  refreshPassives(member);
  const skillDef = member.skill === null ? null : skillDefFor(member, member.skill);
  return {
    device: member.device,
    owner,
    clan: whelpClan(member),
    effects: NO_EFFECTS,
    whelp,
    attack: createAttackState(),
    aim: createAimState(),
    respawn: null,
    skillDef,
    skill: createSkillState(),
    charge,
  };
}

// The world point at the centre of a tile.
function centreOf(tile: TileCoord): Vec2 {
  return { x: tile.col * TILE_SIZE + TILE_SIZE / 2, y: tile.row * TILE_SIZE + TILE_SIZE / 2 };
}
