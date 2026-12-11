import Phaser from "phaser";
import { HOST_SEATS_MAX, HOST_SEATS_MIN } from "../config/net";
import { InputActions } from "../input/InputActions";
import { pressedOnAnyDevice } from "../input/pressedUnion";
import { HOST_BACK_ROW, HOST_CREATE_ROW, HOST_SEATS_ROW, HOST_SETUP, stepHostSetup } from "../state/netMenus";
import { MenuScreen } from "../entities/MenuScreen";
import type { RowSpec } from "../state/menuRows";
import { newBrowserClient } from "../net/browser";
import { closeActiveClient, setActiveClient } from "../net/active";
import type { NetState } from "../net/client";

// Host a session (Network play 02a, REQ-JOIN-4): how many seats are played on this screen, then Create. The relay is contacted when Create is
// confirmed. A refusal or a connection that fails shows its words here and leaves the setup as it was. A session made goes on to the lobby.
export class HostScene extends Phaser.Scene {
  private actions!: InputActions;
  private screen!: MenuScreen;
  private setup = HOST_SETUP;
  private message = "";
  private connecting = false;
  private net: NetState | null = null;

  constructor() {
    super("HostScene");
  }

  create(): void {
    this.setup = HOST_SETUP;
    this.message = "";
    this.connecting = false;
    this.net = null;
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
    if (this.connecting) {
      // Cancel leaves a connection that is slow to answer (the client also ends one that never does).
      if (pressedOnAnyDevice(this.actions).has("cancel")) {
        closeActiveClient();
        this.connecting = false;
        this.net = null;
        this.message = "Cancelled";
        return;
      }
      this.followRelay();
      this.redraw();
      return;
    }
    const step = stepHostSetup(this.setup, pressedOnAnyDevice(this.actions));
    this.setup = step.state;
    if (step.action === "back") {
      this.scene.start("ModeScene");
      return;
    }
    if (step.action === "create") {
      this.create_session();
    }
    this.redraw();
  }

  private create_session(): void {
    this.connecting = true;
    this.message = "";
    const client = newBrowserClient((state) => {
      this.net = state;
    });
    setActiveClient(client);
    client.start();
    client.host(this.setup.seats);
  }

  // The relay's answer: a session goes on to the lobby, anything else says why and goes back to the setup.
  private followRelay(): void {
    const net = this.net;
    if (!net) {
      return;
    }
    if (net.phase === "hosting" && net.id) {
      this.scene.start("LobbyScene", { net: { id: net.id, localSeats: this.setup.seats } });
      return;
    }
    if (net.phase === "closed" || net.message !== "") {
      this.message = net.phase === "closed" ? `Can't host: ${net.closedReason}` : `Can't host: ${net.message}`;
      closeActiveClient();
      this.connecting = false;
      this.net = null;
    }
  }

  private redraw(): void {
    const head: RowSpec[] = [{ kind: "line", text: "HOST A SESSION", tone: "accent" }, { kind: "gap" }];
    const foot: RowSpec[] = [];
    let rows: RowSpec[];
    if (this.connecting) {
      rows = [];
      foot.push({ kind: "line", text: "Creating the session... cancel to stop", tone: "muted" });
    } else {
      rows = [];
      rows[HOST_SEATS_ROW] = { kind: "row", label: "Seats on this screen", value: `< ${this.setup.seats} >`, selectable: true };
      rows[HOST_CREATE_ROW] = { kind: "row", label: "Create the session", value: "", selectable: true };
      rows[HOST_BACK_ROW] = { kind: "row", label: "Back", value: "", selectable: true };
      foot.push({ kind: "gap" }, { kind: "line", text: `Left and right change the seats (${HOST_SEATS_MIN} to ${HOST_SEATS_MAX}). The rest are for players on other screens.`, tone: "muted" });
    }
    if (this.message) {
      foot.push({ kind: "gap" }, { kind: "line", text: this.message, tone: "bad" });
    }
    this.screen.show(head, rows, foot, this.connecting ? -1 : this.setup.cursor);
  }
}
