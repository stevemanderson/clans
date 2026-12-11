import Phaser from "phaser";
import { InputActions } from "../input/InputActions";
import { pressedOnAnyDevice } from "../input/pressedUnion";
import { backspace, BACK_ROW, gridLines, idComplete, idText, JOIN_ROW, NEW_ID_ENTRY, SEATS_ROW, stepIdEntry, typeText, type IdEntry } from "../state/idEntry";
import { MenuScreen } from "../entities/MenuScreen";
import type { RowSpec } from "../state/menuRows";
import { newBrowserClient } from "../net/browser";
import { closeActiveClient, setActiveClient } from "../net/active";
import type { NetState, RelayClient } from "../net/client";
import { seatText, type SeatState } from "../state/characters";
import { CONTROLS_SEND_MS } from "../config/net";
import { snapshots } from "../net/snapshots";
import { controlsFrame, controlsMessage, PressKeeper } from "../state/netInput";
import type { DeviceId } from "../state/players";
import { isStartedMessage, NEW_REMOTE_SEAT, parseLobbyMessage, stepRemoteSeat, type LobbyView, type RemoteSeat } from "../state/remoteSeat";

// Join a session (Network play 02a, REQ-JOIN-6 to 9). The ID is typed, pasted or chosen on a grid, then a seat count and Join. The relay is
// contacted when Join is confirmed, and a refusal keeps the player here with the ID still typed. Once joined the player waits for the host.
export class JoinScene extends Phaser.Scene {
  private actions!: InputActions;
  private screen!: MenuScreen;
  private entry: IdEntry = NEW_ID_ENTRY;
  private client: RelayClient | null = null;
  private net: NetState | null = null;
  private message = "";
  // Once joined (Network play 02b): which device holds each of this browser's seats, what each seat has chosen, and the lobby the host last sent.
  private claims: (DeviceId | null)[] = [];
  private seats: (RemoteSeat | null)[] = [];
  private view: LobbyView | null = null;
  private started = false;
  // Once the host has started (Network play 03): the seats play on the host's screen, and this browser sends their controls.
  private playing = false;
  private readonly presses = new PressKeeper();
  private lastSendMs = 0;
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
    this.claims = [];
    this.seats = [];
    this.view = null;
    this.started = false;
    this.playing = false;
    this.lastSendMs = 0;
    snapshots.reset();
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
    // The host's start can arrive in the same moment as the session closing, so it is read before the phase decides anything.
    if (this.started) {
      this.playing = true;
    }
    if (this.playing) {
      this.stepPlaying();
      return;
    }
    const joined = this.net?.phase === "joined";
    const pressed = pressedOnAnyDevice(this.actions, this.typed);
    this.typed = false;
    if (joined && this.net) {
      if (this.stepJoined(this.net)) {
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
      // The host's messages: its lobby, and that the game has started. Only the host's count (the relay tags the host's as from no seat).
      this.client.onForward = (from, _to, payload) => {
        if (from !== null) {
          return;
        }
        if (isStartedMessage(payload)) {
          this.started = true;
        } else if (snapshots.receive(payload, performance.now())) {
          // A snapshot of the host's game, checked and kept (Network play 04a).
        } else {
          this.view = parseLobbyMessage(payload) ?? this.view;
        }
      };
      setActiveClient(this.client);
      this.client.start();
    }
    this.client.join(this.entry.id, this.entry.seats);
  }

  // The joined lobby (REQ-SEAT-2): a device with no seat takes the first free one of this browser's seats with confirm, and a device that holds
  // one steps it as a guest. Each change goes to the host, which keeps what is valid. Cancel on a seat's first choice gives the seat up, and from
  // a device with no seat it leaves the session. Returns true when the scene has been left.
  private stepJoined(net: NetState): boolean {
    if (this.claims.length !== net.seats.length) {
      this.claims = net.seats.map(() => null);
      this.seats = net.seats.map(() => null);
    }
    const live = new Set(this.actions.devices());
    this.claims.forEach((device, i) => {
      if (device !== null && !live.has(device)) {
        this.give(i);
      }
    });
    for (const device of live) {
      const pressed = this.actions.frame(device)?.pressed;
      if (!pressed) {
        continue;
      }
      const held = this.claims.indexOf(device);
      if (held < 0) {
        const free = this.claims.indexOf(null);
        if (pressed.has("confirm") && free >= 0) {
          this.claims[free] = device;
          this.seats[free] = NEW_REMOTE_SEAT;
          this.send(free);
        } else if (pressed.has("cancel")) {
          this.scene.start("ModeScene");
          return true;
        }
        continue;
      }
      const seat = this.seats[held] ?? NEW_REMOTE_SEAT;
      if (pressed.has("cancel") && seat.stage === "sex") {
        this.give(held);
        continue;
      }
      const next = stepRemoteSeat(seat, pressed);
      if (next !== seat) {
        this.seats[held] = next;
        this.send(held);
      }
    }
    return false;
  }

  // The seats play on the host's screen. Each claimed seat's controls go to the host every CONTROLS_SEND_MS in one message, and the menu button
  // leaves. The relay closing (the host quit) goes back to the mode screen with its words.
  private stepPlaying(): void {
    const net = this.net;
    if (net?.phase === "closed") {
      closeActiveClient();
      this.scene.start("ModeScene", { message: net.closedReason || "The session closed" });
      return;
    }
    // The menu button leaves from any device that is live, so a joiner whose own device has gone is not stuck here.
    if (this.actions.devices().some((d) => this.actions.frame(d)?.pressed.has("menu"))) {
      closeActiveClient();
      this.scene.start("ModeScene", { message: "You left the session." });
      return;
    }
    const frames: { index: number; frame: NonNullable<ReturnType<InputActions["frame"]>> }[] = [];
    for (let i = 0; i < this.claims.length; i++) {
      const device = this.claims[i];
      const frame = device === null ? null : this.actions.frame(device);
      if (frame && this.seats[i]?.stage === "ready") {
        this.presses.note(i, frame.pressed);
        frames.push({ index: i, frame });
      }
    }
    const now = performance.now();
    if (frames.length > 0 && now - this.lastSendMs >= CONTROLS_SEND_MS) {
      this.lastSendMs = now;
      this.client?.sendToHost(controlsMessage(frames.map(({ index, frame }) => controlsFrame(index, frame.move, frame.stickAim, frame.down, this.presses.take(index)))));
    }
    const lines: RowSpec[] = [
      { kind: "line", text: "PLAYING", tone: "accent" },
      { kind: "gap" },
      { kind: "line", text: "Your seats are playing on the host's screen." },
      { kind: "line", text: "Move, aim, attack and use your skill as usual. You see the game when the picture comes.", tone: "muted" },
      { kind: "line", text: snapshotLine(), tone: "muted" },
      { kind: "gap" },
      { kind: "line", text: "Menu leaves the session.", tone: "muted" },
    ];
    this.screen.show(lines, [], [], -1);
  }

  private give(i: number): void {
    // The host takes a locked seat back only by a step to its clan choice, so a locked seat takes that step first.
    const seat = this.seats[i];
    if (seat?.stage === "ready") {
      this.seats[i] = { stage: "clan", clanIndex: seat.clanIndex, make: null, sex: seat.sex };
      this.send(i);
    }
    this.claims[i] = null;
    this.seats[i] = null;
    this.send(i);
  }

  // A seat's choice goes to the host as the seat's place among this browser's seats and its state, or null for a seat given up.
  private send(i: number): void {
    this.client?.sendToHost({ kind: "seat", index: i, seat: this.seats[i] });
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
      const rows: RowSpec[] = [];
      const slots = this.view?.slots ?? net.seats.map((seat) => ({ seat, kind: "remote" as const, text: "", locked: false }));
      for (const slot of slots) {
        const mine = net.seats.indexOf(slot.seat);
        if (mine >= 0) {
          // Its own seat is drawn from what this browser holds, so a press shows at once.
          const seat = this.seats[mine];
          rows.push({ kind: "row", label: `${slot.seat + 1}  You`, value: seat ? seatText(seat as SeatState, [], new Set()) : "confirm on a device to take this seat", tone: seat?.stage === "ready" ? "good" : "text" });
        } else {
          rows.push({ kind: "row", label: `${slot.seat + 1}`, value: slot.text, tone: slot.locked ? "good" : "muted" });
        }
      }
      const foot: RowSpec[] = [
        { kind: "gap" },
        { kind: "line", text: "Confirm on a device takes a seat. Left and right choose, confirm locks it, cancel steps back.", tone: "muted" },
        { kind: "line", text: "Cancel on a device with no seat leaves. The host starts the game.", tone: "muted" },
      ];
      this.screen.show([{ kind: "line", text: `SESSION ${net.id ?? ""}`, tone: "accent" }, { kind: "gap" }], rows, foot, -1);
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

// What the Playing screen says of the host's pictures (Network play 04a): how many have arrived and how long ago the last one came.
function snapshotLine(): string {
  const age = snapshots.ageMs(performance.now());
  return age === null ? "Waiting for the host's picture" : `Pictures from the host: ${snapshots.count}, the last ${Math.round(age)} ms ago`;
}
