import Phaser from "phaser";
import { InputActions } from "../input/InputActions";
import { pressedOnAnyDevice } from "../input/pressedUnion";
import { backspace, BACK_ROW, gridLines, idComplete, idText, JOIN_ROW, NEW_ID_ENTRY, SEATS_ROW, stepIdEntry, typeText, type IdEntry } from "../state/idEntry";
import { MenuScreen } from "../entities/MenuScreen";
import type { RowSpec } from "../state/menuRows";
import { newBrowserClient } from "../net/browser";
import { closeActiveClient, setActiveClient } from "../net/active";
import type { NetState, RelayClient } from "../net/client";

// Join a session (Network play 02a, REQ-JOIN-6 to 9). The ID is typed, pasted or chosen on a grid, then a seat count and Join. The relay is
// contacted when Join is confirmed, and a refusal keeps the player here with the ID still typed. Once joined the player waits for the host.
export class JoinScene extends Phaser.Scene {
  private actions!: InputActions;
  private screen!: MenuScreen;
  private entry: IdEntry = NEW_ID_ENTRY;
  private client: RelayClient | null = null;
  private net: NetState | null = null;
  private message = "";
  // A character was typed this frame, so the keyboard's own presses are not also taken as menu moves.
  private typed = false;
  // The ID in the clipboard is read when pasted: the paste event carries the text.
  private readonly onPaste = (event: ClipboardEvent): void => {
    if (!this.client || this.net?.phase !== "joined") {
      this.entry = typeText(this.entry, event.clipboardData?.getData("text") ?? "");
      this.typed = true;
      event.preventDefault();
    }
  };

  constructor() {
    super("JoinScene");
  }

  create(): void {
    this.entry = NEW_ID_ENTRY;
    this.client = null;
    this.net = null;
    this.message = "";
    this.typed = false;
    this.actions = new InputActions(this);
    this.screen = new MenuScreen(this);
    this.screen.layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => this.screen.layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    // Typing: a character joins the ID, Backspace removes one. Both stop the key being a menu press this frame.
    const onKey = (event: KeyboardEvent): void => {
      if (this.net?.phase === "joined" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.key === "Backspace") {
        this.entry = backspace(this.entry);
        this.typed = true;
      } else if (event.key.length === 1) {
        const before = this.entry.id;
        this.entry = typeText(this.entry, event.key);
        this.typed = this.typed || this.entry.id !== before;
      }
    };
    this.input.keyboard?.on("keydown", onKey);
    window.addEventListener("paste", this.onPaste);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.input.keyboard?.off("keydown", onKey);
      window.removeEventListener("paste", this.onPaste);
      this.actions.destroy();
    });
  }

  update(): void {
    this.actions.update();
    const joined = this.net?.phase === "joined";
    const pressed = pressedOnAnyDevice(this.actions, this.typed);
    this.typed = false;
    if (joined) {
      if (pressed.has("confirm") || pressed.has("cancel")) {
        this.scene.start("ModeScene");
        return;
      }
    } else if (this.client !== null && this.net?.phase === "connecting") {
      // Cancel leaves a connection that is slow to answer (the client also ends one that never does).
      if (pressed.has("cancel")) {
        closeActiveClient();
        this.client = null;
        this.net = null;
        this.message = "Cancelled";
      }
    } else {
      const step = stepIdEntry(this.entry, pressed);
      this.entry = step.entry;
      if (step.action === "back") {
        this.scene.start("ModeScene");
        return;
      }
      if (step.action === "join") {
        this.join();
      }
    }
    this.followRelay();
    this.redraw();
  }

  private join(): void {
    this.message = "";
    if (!this.client) {
      this.client = newBrowserClient((state) => {
        this.net = state;
      });
      setActiveClient(this.client);
      this.client.start();
    }
    this.client.join(this.entry.id, this.entry.seats);
  }

  // A refusal says why and stays. A socket that closed (the host quit, the relay was unreachable) goes back to the mode screen with its words.
  private followRelay(): void {
    const net = this.net;
    if (!net) {
      return;
    }
    if (net.phase === "closed") {
      closeActiveClient();
      this.scene.start("ModeScene", { message: net.closedReason || "The session closed" });
      return;
    }
    if (net.message !== "" && net.phase === "open") {
      this.message = net.message;
    }
  }

  private redraw(): void {
    const net = this.net;
    if (net?.phase === "joined") {
      const seats = net.seats.map((n) => n + 1).join(", ");
      this.screen.show(
        [{ kind: "line", text: "JOINED", tone: "accent" }, { kind: "gap" }],
        [{ kind: "row", label: "Session", value: net.id ?? "", tone: "good" }, { kind: "row", label: "Your seats", value: seats }],
        [{ kind: "gap" }, { kind: "line", text: "Waiting for the host. Confirm or cancel to leave.", tone: "muted" }],
        -1,
      );
      return;
    }
    const head: RowSpec[] = [{ kind: "line", text: "JOIN A SESSION", tone: "accent" }, { kind: "gap" }, { kind: "line", text: idText(this.entry), tone: "text" }, { kind: "gap" }];
    const rows: RowSpec[] = gridLines(this.entry).map((text): RowSpec => ({ kind: "line", text }));
    rows[SEATS_ROW] = { kind: "row", label: "Seats", value: `< ${this.entry.seats} >`, selectable: true };
    rows[JOIN_ROW] = { kind: "row", label: idComplete(this.entry) ? "Join" : "Join (type the 6 characters first)", value: "", selectable: true, tone: idComplete(this.entry) ? "accent" : "muted" };
    rows[BACK_ROW] = { kind: "row", label: "Back", value: "", selectable: true };
    const foot: RowSpec[] = [{ kind: "gap" }, { kind: "line", text: "Type or paste the ID, or choose its characters on the grid", tone: "muted" }];
    if (net?.phase === "connecting") {
      foot.push({ kind: "line", text: "Connecting... cancel to stop", tone: "muted" });
    }
    if (this.message) {
      foot.push({ kind: "gap" }, { kind: "line", text: this.message, tone: "bad" });
    }
    // The grid's rows are lines, so the cursor is the grid's own brackets until it reaches the rows below.
    const selectable = this.entry.row >= SEATS_ROW ? this.entry.row - SEATS_ROW : -1;
    this.screen.show(head, rows, foot, selectable);
  }
}
