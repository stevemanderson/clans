import Phaser from "phaser";
import { JOIN_MESSAGE_SEC, JOIN_REFUSED_TEXT, KEYBOARD_DEVICE, MAX_WHELPS } from "../config/players";
import { InputActions } from "../input/InputActions";
import { ACADEMY } from "../config/maps";
import { canJoin, canStart, DeviceId } from "../state/players";
import { createParty } from "../state/party";

// One joined device in the lobby. Its label is what the slot shows.
interface Entry {
  device: DeviceId;
  label: string;
}

// The first screen (same-screen-multiplayer-01). Each device joins with its confirm input, up to four, and any joined device
// presses start (the menu action: Start on a joystick, ESC or I on the keyboard) to begin the game with everyone who has joined.
// A joystick that is unplugged in the lobby frees its slot.
export class LobbyScene extends Phaser.Scene {
  private actions!: InputActions;
  private joined: Entry[] = [];
  private text!: Phaser.GameObjects.Text;
  private messageSec = 0;
  private lastText = "";

  constructor() {
    super("LobbyScene");
  }

  create(): void {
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
    this.joined = this.joined.filter((e) => live.has(e.device));

    for (const device of this.actions.devices()) {
      const frame = this.actions.frame(device);
      if (!frame || this.joined.some((e) => e.device === device) || !frame.pressed.has("confirm")) {
        continue;
      }
      if (canJoin(this.joined.length)) {
        this.joined.push({ device, label: labelFor(device) });
      } else {
        this.messageSec = JOIN_MESSAGE_SEC;
      }
    }

    // Any joined device's start begins the game with everyone who has joined. The Academy gets the party, built
    // here in join order, so each whelp's progress lives outside the scene from the start (Academy and Trials 01,
    // REQ-94), and starts in the Academy's dorm rooms, not the training ground (Academy and Trials 03, REQ-76).
    const starter = this.joined.find((e) => this.actions.frame(e.device)?.pressed.has("menu"));
    if (starter && canStart(this.joined.length)) {
      this.scene.start("AcademyScene", { party: createParty(this.joined.map((e) => e.device)), map: ACADEMY });
      return;
    }

    this.redraw();
  }

  private redraw(): void {
    const slots: string[] = [];
    for (let i = 0; i < MAX_WHELPS; i++) {
      const entry = this.joined[i];
      slots.push(`${i + 1}  ${entry ? entry.label : "-- open --"}`);
    }
    const lines = [
      "CLANS: THE ACADEMY",
      "",
      "Players",
      ...slots,
      "",
      "Join: A on a joystick, or Enter or E on the keyboard",
      this.joined.length > 0 ? "Start: any joined device presses Start (ESC or I)" : "",
      this.messageSec > 0 ? JOIN_REFUSED_TEXT : "",
    ];
    const next = lines.join("\n");
    if (next !== this.lastText) {
      this.lastText = next;
      this.text.setText(next);
    }
  }

  private layout(width: number, height: number): void {
    const fontPx = Math.max(14, Math.round(Math.min(width, height) * 0.045));
    this.text.setFontSize(fontPx).setPosition(Math.round(width / 2), Math.round(height / 2));
  }
}

// The name a slot shows for a device.
function labelFor(device: DeviceId): string {
  return device === KEYBOARD_DEVICE ? "Keyboard" : "Joystick";
}
