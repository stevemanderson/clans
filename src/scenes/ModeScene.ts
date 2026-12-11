import Phaser from "phaser";
import { InputActions } from "../input/InputActions";
import { pressedOnAnyDevice } from "../input/pressedUnion";
import { MODE_CHOICES, stepMode } from "../state/netMenus";
import { MenuScreen } from "../entities/MenuScreen";
import type { RowSpec } from "../state/menuRows";
import { closeActiveClient } from "../net/active";

// The first screen (Network play 02a, REQ-JOIN-1): Same screen, Host a session or Join a session. Same screen goes on to today's start screen
// and lobby unchanged, and nothing here opens a socket: the relay is first contacted when Host or Join is confirmed on the next screen.
export class ModeScene extends Phaser.Scene {
  private actions!: InputActions;
  private screen!: MenuScreen;
  private cursor = 0;
  private notice = "";

  constructor() {
    super("ModeScene");
  }

  // A scene that sent the player back says why (a refused join, a host that left).
  init(data?: { message?: string }): void {
    this.notice = data?.message ?? "";
    this.cursor = 0;
  }

  create(): void {
    // Arriving here ends any session that was on.
    closeActiveClient();
    this.actions = new InputActions(this);
    this.screen = new MenuScreen(this);
    this.screen.layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => this.screen.layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.actions.destroy();
    });
  }

  update(): void {
    this.actions.update();
    const step = stepMode(this.cursor, pressedOnAnyDevice(this.actions));
    this.cursor = step.cursor;
    if (step.choice === "same") {
      this.scene.start("StartScene");
      return;
    }
    if (step.choice === "host") {
      this.scene.start("HostScene");
      return;
    }
    if (step.choice === "join") {
      this.scene.start("JoinScene");
      return;
    }
    const head: RowSpec[] = [{ kind: "line", text: "CLANS: THE ACADEMY", tone: "accent" }];
    const rows: RowSpec[] = MODE_CHOICES.map((c): RowSpec => ({ kind: "row", label: c.label, value: "", selectable: true }));
    const foot: RowSpec[] = [{ kind: "gap" }, { kind: "line", text: "Up and down to choose, confirm to take it", tone: "muted" }];
    if (this.notice) {
      foot.push({ kind: "gap" }, { kind: "line", text: this.notice, tone: "bad" });
    }
    this.screen.show(head, rows, foot, this.cursor);
  }
}
