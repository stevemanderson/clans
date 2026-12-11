import Phaser from "phaser";
import { CAMERA_PLAYER_ZOOM } from "../config/camera";
import { GEAR_LAYER_ORDER } from "../config/equipment";
import { SNAPSHOT_LOST_MS, SNAPSHOT_WAIT_MS } from "../config/net";

// The fewest milliseconds between two rebuilds of the world.
const MIN_REBUILD_MS = 2000;
import { CSS, FONT_FAMILY } from "../config/theme";
import { Body as BodyState } from "../state/body";
import { BodyView } from "../entities/Body";
import { Creature } from "../entities/Creature";
import { Fireball, playBurstRing } from "../entities/Fireball";
import { GoalPanel } from "../entities/GoalPanel";
import { drawGround } from "../entities/Ground";
import { GroundLoot } from "../entities/GroundLoot";
import { HudStrip } from "../entities/Hud";
import { drawMapBase } from "../entities/MapBase";
import { MENU_TEXT_DEPTH } from "../entities/MenuPage";
import { MinionView } from "../entities/Minion";
import { Obstacles } from "../entities/Obstacles";
import { Projectile } from "../entities/Projectile";
import { Props } from "../entities/Props";
import { playSwingArc } from "../entities/SwingArc";
import { Whelp } from "../entities/Whelp";
import { InputActions } from "../input/InputActions";
import { ControlsPump } from "../net/controlsPump";
import { activeClient, closeActiveClient } from "../net/active";
import { snapshots } from "../net/snapshots";
import { easeZoom, sharedCentre, sharedZoom } from "../state/camera";
import { createCreatureState } from "../state/creature";
import { drawableEvent, planFrame, type DrawPlan, type Held } from "../state/drawPlan";
import { effectColor, type ActiveEffects } from "../state/effects";
import { hudSlots, stripHeight } from "../state/hud";
import { createInventory } from "../state/inventory";
import { mapSizePx } from "../state/maps";
import { DeviceId } from "../state/players";
import { EVENT_BURST, EVENT_FLASH_CREATURE, EVENT_FLASH_WHELP, EVENT_SWING, FX_FREEZE, FX_HASTE, FX_LIGHTNING, FX_POISON, SHOT_FIREBALL, SHOT_ENEMY } from "../state/snapshot";
import { goalProgress, type TrialDefeats } from "../state/trials";
import { formatTrialTime } from "../state/trialRun";
import { createWhelpStats, type WhelpStats } from "../state/whelpStats";
import { clanById } from "../state/worldNames";
import { Vec2 } from "../state/movement";
import type { MinionState } from "../state/minion";
import type { ProjectileState } from "../state/projectile";
import type { CreatureState } from "../state/creature";

// The effects on a whelp or a creature as the entities read them. They look only at which are present, never at their definitions.
function effectsFromBits(bits: number): ActiveEffects {
  const out: ActiveEffects = {};
  if (bits & FX_POISON) out.poison = {} as never;
  if (bits & FX_FREEZE) out.freeze = {} as never;
  if (bits & FX_LIGHTNING) out.lightning = {} as never;
  if (bits & FX_HASTE) out.haste = {} as never;
  return out;
}

// What a joiner's whelp is made of: its stats and gear are written into these each frame from the snapshot.
interface RemoteWhelp {
  whelp: Whelp;
  strip: HudStrip;
  stats: WhelpStats;
}

// The host's world, drawn on a joiner's screen (Network play 04b). It runs no game rule: every frame it turns the latest snapshots into a draw plan (state/drawPlan.ts)
// and shows it with the same entities, textures, camera and HUD as the Academy. It also sends this browser's controls to the host.
export class RemoteScene extends Phaser.Scene {
  private actions!: InputActions;
  private claims: (DeviceId | null)[] = [];
  private seats: number[] = [];
  private party: number[] | null = null;
  private readonly pump = new ControlsPump();
  private waitText!: Phaser.GameObjects.Text;

  // Built once the first snapshot names a map, and again when the map changes.
  private mapName: string | null = null;
  // The Trial the goal panel was built for; a different one rebuilds the world, so a host cannot give the panel more goals than it has lines.
  private trialId: string | null = null;
  // When the world was last rebuilt for a new map or Trial: a host that flips them quickly is left, not followed.
  private lastRebuildMs = 0;
  private waitingSinceMs = 0;
  private hudCamera!: Phaser.Cameras.Scene2D.Camera;
  private noticeText!: Phaser.GameObjects.Text;
  private goalPanel: GoalPanel | null = null;
  private zoom = 1;
  // The first frame snaps the camera to where it should be, as the Academy's layout does, and later ones ease.
  private snapCamera = true;
  private readonly whelps = new Map<number, RemoteWhelp>();
  private readonly creatures = new Map<number, { view: Creature; state: CreatureState }>();
  private readonly minions: { view: MinionView; type: string }[] = [];
  private readonly bodies: { view: BodyView; type: string }[] = [];
  private readonly shots: { view: Projectile | Fireball; fireball: boolean }[] = [];
  private readonly drops = new Map<string, GroundLoot>();

  constructor() {
    super("RemoteScene");
  }

  init(data: { claims?: (DeviceId | null)[]; seats?: number[]; party?: number[] | null }): void {
    this.claims = data.claims ?? [];
    this.seats = data.seats ?? [];
    this.party = data.party ?? null;
  }

  create(): void {
    this.mapName = null;
    this.trialId = null;
    this.waitingSinceMs = performance.now();
    this.goalPanel = null;
    this.zoom = 1;
    this.snapCamera = true;
    this.whelps.clear();
    this.creatures.clear();
    this.minions.length = 0;
    this.bodies.length = 0;
    this.shots.length = 0;
    this.drops.clear();
    this.actions = new InputActions(this);
    this.waitText = this.add.text(this.scale.width / 2, this.scale.height / 2, "Waiting for the host's picture", { fontFamily: FONT_FAMILY, color: CSS.notice }).setOrigin(0.5);
    // The host's pictures arrive through the one client; only the host's messages count (the relay tags the host's as from no seat).
    const client = activeClient();
    if (client) {
      client.onForward = (from, _to, payload) => {
        if (from === null) {
          snapshots.receive(payload, performance.now());
        }
      };
    }
    const onResize = (size: Phaser.Structs.Size): void => {
      this.layout(size.width, size.height);
      this.waitText.setPosition(size.width / 2, size.height / 2);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.actions.destroy();
      if (client) {
        client.onForward = null;
      }
    });
  }

  update(time: number, delta: number): void {
    this.actions.update();
    const net = activeClient()?.state;
    if (!net || net.phase === "closed") {
      closeActiveClient();
      this.scene.start("ModeScene", { message: net?.closedReason || "The session closed" });
      return;
    }
    // The menu button leaves from any device that is live, so a joiner whose own device has gone is not stuck here.
    if (this.actions.devices().some((d) => this.actions.frame(d)?.pressed.has("menu"))) {
      closeActiveClient();
      this.scene.start("ModeScene", { message: "You left the session." });
      return;
    }
    this.sendControls();

    const now = performance.now();
    const next: Held | null = snapshots.latest ? { snapshot: snapshots.latest, atMs: snapshots.lastAtMs } : null;
    if (next === null) {
      if (now - this.waitingSinceMs > SNAPSHOT_WAIT_MS) {
        closeActiveClient();
        this.scene.start("ModeScene", { message: "The host never sent a picture." });
      }
      return;
    }
    const prev: Held | null = snapshots.previous ? { snapshot: snapshots.previous, atMs: snapshots.previousAtMs } : null;
    const plan = planFrame(prev, next, now);
    if (plan === null) {
      closeActiveClient();
      this.scene.start("ModeScene", { message: "The host is on a map this version of the game does not have." });
      return;
    }
    if (this.mapName !== plan.map.name || this.trialId !== (plan.trial?.def.id ?? null)) {
      if (this.mapName !== null) {
        // The map or Trial changed (a Trial began or ended): everything is rebuilt for the new one, unless the host keeps changing it.
        if (now - this.lastRebuildMs < MIN_REBUILD_MS) {
          closeActiveClient();
          this.scene.start("ModeScene", { message: "The host keeps changing the map." });
          return;
        }
        this.scene.restart({ claims: this.claims, seats: this.seats, party: this.party });
        return;
      }
      this.buildWorld(plan);
    }
    this.waitText.setVisible(false);
    this.show(plan, time / 1000, delta / 1000);
    const lost = now - snapshots.lastAtMs > SNAPSHOT_LOST_MS;
    const text = lost ? "Connection to the host lost" : plan.notice;
    this.noticeText.setText(text ?? "").setVisible(text !== null);
  }

  // This browser's controls go to the host, for each of its seats that is in the party (the host only includes locked seats).
  private sendControls(): void {
    const client = activeClient();
    if (!client) {
      return;
    }
    this.pump.step(
      (payload) => client.sendToHost(payload),
      this.claims,
      (i) => this.party === null || this.party.indexOf(this.seats[i]) >= 0,
      (device) => this.actions.frame(device),
      performance.now(),
    );
  }

  // The ground, obstacles, props, the two cameras and the Trial's goal panel, as the Academy sets them up.
  private buildWorld(plan: DrawPlan): void {
    const map = plan.map;
    this.mapName = map.name;
    this.trialId = plan.trial?.def.id ?? null;
    this.lastRebuildMs = performance.now();
    const groundGraphics = drawMapBase(this, map);
    const painted = map.ground ? [drawGround(this, map.ground, map.cols, map.rows)] : [];
    const obstacles = new Obstacles(this, map.obstacles);
    const props = new Props(this, map.props ?? []);
    this.goalPanel = plan.trial ? new GoalPanel(this, plan.trial.def.goals.length) : null;
    this.noticeText = this.add.text(8, 8, "", { fontFamily: FONT_FAMILY, color: CSS.notice, backgroundColor: CSS.backdrop }).setDepth(MENU_TEXT_DEPTH + 10).setVisible(false);
    this.hudCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, "hud");
    this.cameras.main.ignore([this.noticeText, ...(this.goalPanel?.objects ?? [])]);
    this.hudCamera.ignore([groundGraphics, ...painted, ...obstacles.objects, ...props.objects]);
    this.layout(this.scale.width, this.scale.height);
  }

  private layout(width: number, height: number): void {
    if (this.mapName === null) {
      return;
    }
    const strip = stripHeight(height);
    this.cameras.main.setViewport(0, 0, width, height - strip);
    this.hudCamera.setViewport(0, 0, width, height);
    const top = height - strip;
    const strips = [...this.whelps.entries()].sort((a, b) => a[0] - b[0]).map(([, w]) => w.strip);
    if (strips.length > 0) {
      hudSlots(strips.length, width).forEach((slot, i) => strips[i]?.layout(slot, top, strip));
    }
    this.goalPanel?.layout(width, height);
  }

  // Shows one frame's plan: every list is brought to what the plan holds, and the events of a snapshot not yet played are played once.
  private show(plan: DrawPlan, timeSec: number, dtSec: number): void {
    this.showWhelps(plan, timeSec);
    this.showCreatures(plan, timeSec);
    this.showMinions(plan);
    this.showBodies(plan);
    this.showShots(plan);
    this.showDrops(plan);
    this.playEvents(snapshots.takeEvents().map(drawableEvent));
    if (this.goalPanel && plan.trial) {
      const total = plan.trial.def.map.creatureSpawns.length;
      const defeats: TrialDefeats = { monsters: Array.from({ length: total }, (_, k) => k < plan.trial!.defeated), boss: plan.trial.boss };
      this.goalPanel.update(formatTrialTime(plan.trial.sec), goalProgress(plan.trial.def.goals, defeats));
    }
    this.followWhelps(plan, dtSec);
  }

  private showWhelps(plan: DrawPlan, timeSec: number): void {
    const present = new Set<number>();
    for (const w of plan.whelps) {
      present.add(w.seat);
      let held = this.whelps.get(w.seat);
      if (!held) {
        held = this.addWhelp(plan, w.seat);
      }
      const { whelp, strip, stats } = held;
      stats.hp = w.hp;
      stats.maxHp = w.maxHp;
      stats.xp = w.xp;
      stats.level = w.level;
      stats.unspentPoints = w.unspent;
      GEAR_LAYER_ORDER.forEach((slot, i) => (whelp.inventory.equipped[slot] = w.wornItems[i] ?? null));
      whelp.showRemote({ x: w.x, y: w.y }, w.face as never, w.frame, w.down);
      const fx = effectsFromBits(w.fx);
      whelp.showEffect(w.down ? null : effectColor(fx, timeSec));
      strip.update(stats, w.ready, fx, w.cooldown);
    }
    for (const [seat, held] of [...this.whelps]) {
      if (!present.has(seat)) {
        held.whelp.sprite.destroy();
        held.whelp.glow.destroy();
        held.strip.objects.forEach((o) => o.destroy());
        this.whelps.delete(seat);
        this.layout(this.scale.width, this.scale.height);
      }
    }
  }

  private addWhelp(plan: DrawPlan, seat: number): RemoteWhelp {
    const row = plan.whelps.find((w) => w.seat === seat)!;
    const clan = clanById(row.clan)!;
    const stats = createWhelpStats();
    const inventory = createInventory();
    const grid = { cols: plan.map.cols, rows: plan.map.rows };
    const whelp = new Whelp(this, { col: 0, row: 0 }, { body: clan.color, marking: clan.marking, outline: row.color }, stats, inventory, [], grid, row.sex === "female" ? "female" : "male");
    const strip = new HudStrip(this, seat + 1, row.color);
    this.hudCamera.ignore([whelp.sprite, whelp.glow]);
    this.cameras.main.ignore(strip.objects);
    // The strips of this browser's own seats say so for a few seconds.
    if (this.party !== null && this.seats.includes(this.party[seat])) {
      strip.showNotice("You");
    }
    const held = { whelp, strip, stats };
    this.whelps.set(seat, held);
    this.layout(this.scale.width, this.scale.height);
    return held;
  }

  private showCreatures(plan: DrawPlan, timeSec: number): void {
    const present = new Set<number>();
    for (const c of plan.creatures) {
      present.add(c.i);
      let held = this.creatures.get(c.i);
      if (!held) {
        const state = createCreatureState({ x: c.x, y: c.y }, c.type, () => ({ x: c.x, y: c.y }));
        const view = new Creature(this, state);
        this.hudCamera.ignore(view.objects);
        held = { view, state };
        this.creatures.set(c.i, held);
      }
      held.state.type = c.type;
      held.state.position = { x: c.x, y: c.y };
      held.state.hp = c.hp;
      held.state.mode = c.engaged ? "engage" : "roam";
      held.state.defeated = false;
      held.state.effects = effectsFromBits(c.fx);
      held.view.show(held.state, timeSec);
    }
    for (const [i, held] of this.creatures) {
      if (!present.has(i)) {
        held.view.objects.forEach((o) => o.destroy());
        this.creatures.delete(i);
      }
    }
  }

  private showMinions(plan: DrawPlan): void {
    plan.minions.forEach((m, i) => {
      const state: MinionState = { type: m.type, position: { x: m.x, y: m.y }, hp: m.hp, maxHp: m.maxHp, leftSec: m.leftSec, attackCooldownSec: 0 };
      let held = this.minions[i];
      if (held && held.type !== m.type.id) {
        held.view.destroy();
        held = undefined as never;
      }
      if (!held) {
        const view = new MinionView(this, state);
        this.hudCamera.ignore(view.objects);
        held = { view, type: m.type.id };
        this.minions[i] = held;
      }
      held.view.show(state);
    });
    while (this.minions.length > plan.minions.length) {
      this.minions.pop()!.view.destroy();
    }
  }

  private showBodies(plan: DrawPlan): void {
    plan.bodies.forEach((b, i) => {
      const state: BodyState = { type: b.type, position: { x: b.x, y: b.y }, leftSec: b.leftSec };
      let held = this.bodies[i];
      if (held && held.type !== b.type.id) {
        held.view.destroy();
        held = undefined as never;
      }
      if (!held) {
        const view = new BodyView(this, state);
        this.hudCamera.ignore(view.objects);
        held = { view, type: b.type.id };
        this.bodies[i] = held;
      }
      held.view.show(state);
    });
    while (this.bodies.length > plan.bodies.length) {
      this.bodies.pop()!.view.destroy();
    }
  }

  private showShots(plan: DrawPlan): void {
    plan.shots.forEach((s, i) => {
      const fireball = s.kind === SHOT_FIREBALL;
      let held = this.shots[i];
      if (held && held.fireball !== fireball) {
        held.view.destroy();
        held = undefined as never;
      }
      if (!held) {
        const view = fireball ? new Fireball(this) : new Projectile(this);
        this.hudCamera.ignore(view.objects);
        held = { view, fireball };
        this.shots[i] = held;
      }
      const state: ProjectileState = { position: { x: s.x, y: s.y }, dir: { x: s.dx, y: s.dy }, speedPx: 0, reachLeftPx: 0, damage: 0, side: s.kind === SHOT_ENEMY ? "enemy" : "whelp" };
      held.view.show(state);
    });
    while (this.shots.length > plan.shots.length) {
      this.shots.pop()!.view.destroy();
    }
  }

  private showDrops(plan: DrawPlan): void {
    const keys = new Set<string>();
    for (const d of plan.drops) {
      const key = `${d.col},${d.row}`;
      keys.add(key);
      if (!this.drops.has(key)) {
        const loot = new GroundLoot(this, { col: d.col, row: d.row });
        this.hudCamera.ignore(loot.objects);
        this.drops.set(key, loot);
      }
    }
    for (const [key, loot] of [...this.drops]) {
      if (!keys.has(key)) {
        loot.destroy();
        this.drops.delete(key);
      }
    }
  }

  // The one-shot happenings of a snapshot, each played once. A flash on a whelp or creature this scene does not have is skipped.
  private playEvents(events: number[][]): void {
    for (const e of events) {
      if (e[0] === EVENT_SWING) {
        playSwingArc(this, { x: e[1], y: e[2] }, { x: e[3], y: e[4] }, e[5], this.hudCamera, e[6] > 0 ? (e[6] * Math.PI) / 180 : undefined);
      } else if (e[0] === EVENT_BURST) {
        playBurstRing(this, { x: e[1], y: e[2] }, e[3], this.hudCamera, e[4] >= 0 ? e[4] : undefined);
      } else if (e[0] === EVENT_FLASH_WHELP) {
        this.whelps.get(e[1])?.whelp.flash(e[2]);
      } else if (e[0] === EVENT_FLASH_CREATURE) {
        this.creatures.get(e[1])?.view.flash();
      }
    }
  }

  // The camera frames every whelp that is up, as the Academy's does.
  private followWhelps(plan: DrawPlan, dtSec: number): void {
    const cam = this.cameras.main;
    const living: Vec2[] = plan.whelps.filter((w) => !w.down).map((w) => ({ x: w.x, y: w.y }));
    const target = sharedZoom(living, { width: cam.width, height: cam.height }, CAMERA_PLAYER_ZOOM);
    this.zoom = easeZoom(this.zoom, target, dtSec, this.snapCamera);
    this.snapCamera = false;
    cam.setZoom(this.zoom);
    const view = { width: cam.width / this.zoom, height: cam.height / this.zoom };
    const centre = sharedCentre(living, mapSizePx(plan.map), view);
    cam.centerOn(centre.x, centre.y);
  }
}

