import Phaser from "phaser";
import { JOIN_MESSAGE_SEC, JOIN_REFUSED_TEXT, KEYBOARD_DEVICE, MAX_WHELPS, TOUCH_DEVICE } from "../config/players";
import { InputActions } from "../input/InputActions";
import { touchControls } from "../input/TouchControls";
import { ACADEMY } from "../config/maps";
import { canJoin, canStart, DeviceId } from "../state/players";
import { createParty } from "../state/party";
import { CLANS } from "../config/clans";
import { ClanChoice, clanChoiceText, findClan, stepClanChoice, validateClans } from "../state/clans";
import { validateSkills } from "../state/skill";
import { SessionRecord } from "../state/save";
import { allClaimed, ClaimState, dropDevice, newClaims, resumeSession, stepClaim } from "../state/session";

// One joined device in the lobby. Its label is what the slot shows, and its choice is the clan it is on and whether
// it is locked (Clans 01, REQ-125).
interface Entry {
  device: DeviceId;
  label: string;
  choice: ClanChoice;
}

// The first screen (same-screen-multiplayer-01). Each device joins with its confirm input, up to four, and any joined device
// presses start (the menu action: Start on a joystick, ESC or I on the keyboard) to begin the game with everyone who has joined.
// A joystick that is unplugged in the lobby frees its slot, and its clan choice with it.
// Each joined device picks its whelp's clan with left and right, locks it with confirm and unlocks it with cancel (Clans 01,
// REQ-125). Start works only once every joined device has locked a clan.
export class LobbyScene extends Phaser.Scene {
  private actions!: InputActions;
  private joined: Entry[] = [];
  private text!: Phaser.GameObjects.Text;
  private messageSec = 0;
  private lastText = "";
  // A saved session being resumed (Persistence 02, REQ-PER-8): its seats wait here for a device each. Null for a new game.
  private resume: SessionRecord | null = null;
  private claims: ClaimState = newClaims(0);
  private resumeMessage = "";

  constructor() {
    super("LobbyScene");
  }

  init(data?: { resume?: SessionRecord }): void {
    this.resume = data?.resume ?? null;
    this.claims = newClaims(this.resume?.seats.length ?? 0);
    this.resumeMessage = "";
  }

  create(): void {
    // The clan table is checked before the lobby offers it (Clans 01, REQ-124).
    validateSkills();
    validateClans();
    this.joined = [];
    this.messageSec = 0;
    this.lastText = "";
    this.actions = new InputActions(this);
    this.text = this.add.text(0, 0, "", { fontFamily: "monospace", color: "#e8edf5", align: "center" }).setOrigin(0.5);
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
    this.actions.update();
    this.messageSec = Math.max(0, this.messageSec - delta / 1000);

    // A joystick that has been unplugged gives up its slot.
    const live = new Set(this.actions.devices());
    if (this.resume) {
      this.updateResume(live);
      return;
    }
    this.joined = this.joined.filter((e) => live.has(e.device));

    // Each device steps its slot once a frame (state/clans.ts), so the press that joins a slot cannot also lock it.
    for (const device of this.actions.devices()) {
      const frame = this.actions.frame(device);
      if (!frame) {
        continue;
      }
      const entry = this.joined.find((e) => e.device === device);
      if (entry) {
        entry.choice = stepClanChoice(entry.choice, frame.pressed);
        continue;
      }
      // An open slot's confirm joins it, choosing the first clan.
      const choice = stepClanChoice(undefined, frame.pressed);
      if (!choice) {
        continue;
      }
      if (canJoin(this.joined.length)) {
        this.joined.push({ device, label: labelFor(device), choice });
      } else {
        this.messageSec = JOIN_MESSAGE_SEC;
      }
    }

    // Any joined device's start begins the game with everyone who has joined. The Academy gets the party, built
    // here in join order, so each whelp's progress lives outside the scene from the start (Academy and Trials 01,
    // REQ-94), and starts in the Academy's dorm rooms, not the training ground (Academy and Trials 03, REQ-76).
    // Each member takes the clan its slot locked (Clans 01, REQ-127).
    const starter = this.joined.find((e) => this.actions.frame(e.device)?.pressed.has("menu"));
    if (starter && canStart(this.joined.length, this.lockedCount())) {
      const party = createParty(
        this.joined.map((e) => e.device),
        this.joined.map((e) => CLANS[e.choice.clanIndex].id),
      );
      this.scene.start("AcademyScene", { party, map: ACADEMY });
      return;
    }

    this.redraw();
  }

  // Resuming (REQ-PER-8, REQ-PER-9): each device chooses a waiting seat, and once every seat has one the Academy opens with the saved state.
  private updateResume(live: ReadonlySet<DeviceId>): void {
    const record = this.resume!;
    for (const device of Object.keys(this.claims.cursors).concat(this.claims.claims.filter((d): d is DeviceId => d !== null))) {
      if (!live.has(device)) {
        this.claims = dropDevice(this.claims, device);
      }
    }
    for (const device of live) {
      const frame = this.actions.frame(device);
      // Cancel from a device with no seat and no place in the choosing goes back to the start screen, so a wrong pick is not a dead end.
      if (frame?.pressed.has("cancel") && !this.claims.claims.includes(device) && !(device in this.claims.cursors)) {
        this.scene.start("StartScene");
        return;
      }
      if (frame) {
        this.claims = stepClaim(this.claims, device, frame.pressed);
      }
    }
    if (allClaimed(this.claims)) {
      const resumed = resumeSession(record, this.claims.claims);
      if (resumed.ok) {
        this.scene.start("AcademyScene", { party: resumed.party, map: ACADEMY, completed: resumed.completed, seen: resumed.seen, shop: resumed.shop, session: resumed.info });
        return;
      }
      this.resumeMessage = resumed.message;
      this.claims = newClaims(record.seats.length);
    }
    const lines = [`RESUME: ${record.name}`, "", "Seats"];
    record.seats.forEach((seat, i) => {
      const holder = this.claims.claims[i];
      const looking = Object.entries(this.claims.cursors).filter(([d, at]) => at === i && !this.claims.claims.includes(d)).map(([d]) => labelFor(d));
      lines.push(`${i + 1}  ${findClan(seat.clan).name}  Lv ${seat.member?.stats.level ?? "?"}  ${holder ? `${labelFor(holder)} (ready)` : looking.length > 0 ? `< ${looking.join(", ")} >` : "-- waiting --"}`);
    });
    lines.push("", "Join: confirm. Left and right to pick a seat, confirm to take it, cancel to give it up (cancel again: back to the list)", "The game starts when every seat has a device", this.resumeMessage);
    const next = lines.join("\n");
    if (next !== this.lastText) {
      this.lastText = next;
      this.text.setText(next);
    }
  }

  private redraw(): void {
    const slots: string[] = [];
    for (let i = 0; i < MAX_WHELPS; i++) {
      const entry = this.joined[i];
      slots.push(`${i + 1}  ${entry ? `${entry.label}  ${clanChoiceText(entry.choice)}` : "-- open --"}`);
    }
    const allLocked = canStart(this.joined.length, this.lockedCount());
    const lines = [
      "CLANS: THE ACADEMY",
      "",
      "Players",
      ...slots,
      "",
      touchControls() ? "Join: USE, A on a joystick, or Enter or E" : "Join: A on a joystick, or Enter or E on the keyboard",
      this.joined.length > 0 ? "Clan: left and right to change, confirm to lock, cancel to unlock" : "",
      this.joined.length === 0 ? "" : allLocked ? "Start: any joined device presses Start (ESC or I)" : "Every player picks a clan",
      this.messageSec > 0 ? JOIN_REFUSED_TEXT : "",
    ];
    const next = lines.join("\n");
    if (next !== this.lastText) {
      this.lastText = next;
      this.text.setText(next);
    }
  }

  private lockedCount(): number {
    return this.joined.filter((e) => e.choice.locked).length;
  }

  private layout(width: number, height: number): void {
    const fontPx = Math.max(14, Math.round(Math.min(width, height) * 0.045));
    this.text.setFontSize(fontPx).setPosition(Math.round(width / 2), Math.round(height / 2));
  }
}

// The name a slot shows for a device.
function labelFor(device: DeviceId): string {
  if (device === KEYBOARD_DEVICE) {
    return "Keyboard";
  }
  return device === TOUCH_DEVICE ? "Touch" : "Joystick";
}
