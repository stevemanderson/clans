// The relay client (Network play 02a, REQ-JOIN-2, 3, 8, 9). A pure state machine over an injected socket and timers, so it is checked
// against the real relay and with fakes without a browser. Every frame the relay sends is untrusted: a field of the wrong type is ignored.
import { HEARTBEAT_MS, RELAY_BAD_FRAME_TEXT, RELAY_NO_ANSWER_TEXT, RELAY_REPLY_MS, RELAY_LOST_TEXT, RELAY_UNREACHABLE_TEXT } from "../config/net";
import { SESSION_ID_ALPHABET, SESSION_ID_LENGTH } from "../relay/core";

export interface Transport {
  send(text: string): void;
  close(): void;
}
export interface SocketHandlers {
  onOpen(): void;
  onMessage(text: string): void;
  onClose(code: number, reason: string): void;
}
export type SocketFactory = (handlers: SocketHandlers) => Transport;
export interface Timers {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  // Frees what the timers hold (a worker). Called when the client is over, whether or not its socket ever opened.
  dispose?(): void;
}

// connecting: the socket is not open yet. open: connected, no session. hosting and joined: in a session. closed: over, and `closedReason` says why.
export type NetPhase = "connecting" | "open" | "hosting" | "joined" | "closed";

export interface NetState {
  phase: NetPhase;
  role: "host" | "join" | null;
  // The session's ID, once the relay has given or accepted it.
  id: string | null;
  // The seats this browser holds, in the relay's numbering (from 0).
  seats: number[];
  // The seats other browsers hold, as the host hears of them.
  remoteSeats: number[];
  // The same seats grouped by joiner, each in the order the relay gave them (Network play 02b). The first seat of a group is the sender's tag on
  // everything that joiner sends.
  joiners: number[][];
  // The relay's last refusal or error for a request, kept until the next request.
  message: string;
  closedReason: string;
}

const MAX_TEXT = 120;

// A relay's words, kept to a printable, bounded string before they are drawn.
export function safeText(value: unknown): string {
  return typeof value === "string" ? value.replace(/[^\x20-\x7e]/g, "").slice(0, MAX_TEXT) : "";
}

export function validSessionId(id: unknown): id is string {
  return typeof id === "string" && id.length === SESSION_ID_LENGTH && [...id].every((c) => SESSION_ID_ALPHABET.includes(c));
}

function seatList(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length > 4) {
    return null;
  }
  return value.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) ? (value as number[]) : null;
}

export class RelayClient {
  private transport: Transport | null = null;
  private pending: string | null = null;
  // A create or join has been sent and not answered, so a second one is ignored (edge cases).
  private busy = false;
  private beat: unknown = null;
  private replyTimer: ReturnType<typeof setTimeout> | null = null;
  // Called with each game payload the relay forwards (Network play 02b): which seat sent it (a joiner's first seat, null from the host), which seat it
  // was for, and the untrusted payload.
  // Called as each joiner arrives or leaves, in the order the relay said so (Network play 02b), so the host can tell a seat that was freed and taken
  // again from one that never changed.
  onSeats: ((change: "joined" | "freed", seats: number[]) => void) | null = null;
  onForward: ((fromSeat: number | null, toSeat: number | null, payload: unknown) => void) | null = null;
  private current: NetState = { phase: "connecting", role: null, id: null, seats: [], remoteSeats: [], joiners: [], message: "", closedReason: "" };

  constructor(
    private readonly factory: SocketFactory,
    private readonly timers: Timers,
    private readonly onChange: (state: NetState) => void = () => {},
    private readonly heartbeatMs: number = HEARTBEAT_MS,
    private readonly replyMs: number = RELAY_REPLY_MS,
  ) {}

  get state(): NetState {
    return this.current;
  }

  // Opens the socket. Called once, when the player confirms Host or Join.
  start(): void {
    if (this.transport) {
      return;
    }
    this.transport = this.factory({
      onOpen: () => this.opened(),
      onMessage: (text) => this.received(text),
      onClose: (_code, reason) => this.closed(reason),
    });
  }

  // Asks for a session with `seats` seats played on this browser (REQ-JOIN-4). The request waits for the socket to open.
  host(seats: number): void {
    if (this.busy || this.current.phase === "closed" || this.current.role !== null) {
      return;
    }
    this.current = { ...this.current, role: "host", message: "" };
    this.request({ type: "create", seats });
  }

  // Asks to join a session. Called again after a refusal, on the same socket.
  join(id: string, seats: number): void {
    if (this.busy || this.current.phase === "closed" || this.current.phase === "joined" || this.current.phase === "hosting") {
      return;
    }
    this.current = { ...this.current, role: "join", message: "" };
    this.request({ type: "join", id, seats });
  }

  // The host sends a payload to the joiner that holds `seat`, or a joiner sends one to the host. Nothing is sent outside a session.
  sendToSeat(seat: number, payload: unknown): void {
    if (this.current.role === "host" && this.current.phase === "hosting") {
      this.transport?.send(JSON.stringify({ type: "message", seat, payload }));
    }
  }

  // One message from the host to every joiner (Network play 04a). The relay copies it, so the host's message count does not grow with the joiners.
  // Returns whether it was handed to the connection.
  sendToAll(payload: unknown): boolean {
    if (this.current.role === "host" && this.current.phase === "hosting" && this.transport) {
      this.transport.send(JSON.stringify({ type: "message", seat: "all", payload }));
      return true;
    }
    return false;
  }

  sendToHost(payload: unknown): void {
    if (this.current.role === "join" && this.current.phase === "joined") {
      this.transport?.send(JSON.stringify({ type: "message", payload }));
    }
  }

  // Leaves the session and closes the socket.
  leave(): void {
    this.finish("");
  }

  private request(frame: object): void {
    this.busy = true;
    // A relay that never answers (a connection that hangs) ends the request with words, not a screen that waits for ever.
    this.disarm();
    this.replyTimer = setTimeout(() => this.finish(this.current.phase === "connecting" ? RELAY_UNREACHABLE_TEXT : RELAY_NO_ANSWER_TEXT), this.replyMs);
    const text = JSON.stringify(frame);
    if (this.current.phase === "connecting") {
      this.pending = text;
    } else {
      this.transport?.send(text);
    }
    this.emit();
  }

  private opened(): void {
    if (this.current.phase !== "connecting") {
      return;
    }
    this.current = { ...this.current, phase: "open" };
    this.beat = this.timers.setInterval(() => this.transport?.send(JSON.stringify({ type: "heartbeat" })), this.heartbeatMs);
    if (this.pending !== null) {
      this.transport?.send(this.pending);
      this.pending = null;
    }
    this.emit();
  }

  private received(text: string): void {
    let frame: unknown;
    try {
      frame = JSON.parse(text);
    } catch {
      this.finish(RELAY_BAD_FRAME_TEXT);
      return;
    }
    if (frame === null || typeof frame !== "object" || Array.isArray(frame)) {
      return;
    }
    const f = frame as Record<string, unknown>;
    const s = this.current;
    switch (f.type) {
      case "created": {
        const seats = seatList(f.seats);
        if (s.role === "host" && this.busy && validSessionId(f.id) && seats) {
          this.answered();
          this.set({ phase: "hosting", id: f.id, seats });
        }
        return;
      }
      case "joined": {
        const seats = seatList(f.seats);
        if (!seats) {
          return;
        }
        if (s.role === "host" && s.phase === "hosting") {
          // The relay tags a joiner's messages with its lowest seat, so a group is kept in order and its first seat is that tag.
          const group = [...seats].sort((a, b) => a - b);
          const joiners = [...s.joiners.filter((g) => !g.some((n) => group.includes(n))), group].sort((a, b) => a[0] - b[0]);
          this.set({ joiners, remoteSeats: joiners.flat().sort() });
          this.onSeats?.("joined", group);
        } else if (s.role === "join" && s.phase === "open" && this.busy) {
          this.answered();
          this.set({ phase: "joined", seats });
        }
        return;
      }
      case "seatFreed": {
        const seats = seatList(f.seats);
        if (seats && s.role === "host" && s.phase === "hosting") {
          const joiners = s.joiners.filter((g) => !g.some((n) => seats.includes(n)));
          this.set({ joiners, remoteSeats: joiners.flat().sort() });
          this.onSeats?.("freed", [...seats]);
        }
        return;
      }
      case "refused":
      case "error":
        this.answered();
        this.set({ message: safeText(f.reason) || "The relay refused" });
        return;
      case "sessionClosed":
        this.finish(safeText(f.reason) || RELAY_LOST_TEXT);
        return;
      case "forward": {
        const from = f.fromSeat === null || (Number.isInteger(f.fromSeat) && (f.fromSeat as number) >= 0 && (f.fromSeat as number) <= 3) ? (f.fromSeat as number | null) : undefined;
        const to = f.toSeat === null || (Number.isInteger(f.toSeat) && (f.toSeat as number) >= 0 && (f.toSeat as number) <= 3) ? (f.toSeat as number | null) : undefined;
        if (from !== undefined && to !== undefined && (s.phase === "hosting" || s.phase === "joined")) {
          this.onForward?.(from, to, f.payload);
        }
        return;
      }
      default:
        // Anything else the relay might send is not part of this client's protocol.
        return;
    }
  }

  private closed(reason: string): void {
    if (this.current.phase === "closed") {
      return;
    }
    const why = safeText(reason) || (this.current.phase === "connecting" ? RELAY_UNREACHABLE_TEXT : RELAY_LOST_TEXT);
    this.finish(why, false);
  }

  private finish(reason: string, closeTransport = true): void {
    if (this.current.phase === "closed") {
      return;
    }
    if (this.beat !== null) {
      this.timers.clearInterval(this.beat);
      this.beat = null;
    }
    this.answered();
    this.pending = null;
    this.timers.dispose?.();
    this.set({ phase: "closed", closedReason: reason });
    if (closeTransport) {
      try {
        this.transport?.close();
      } catch {
        // Already gone.
      }
    }
  }

  // The request that was in flight has its answer.
  private answered(): void {
    this.busy = false;
    this.disarm();
  }

  private disarm(): void {
    if (this.replyTimer !== null) {
      clearTimeout(this.replyTimer);
      this.replyTimer = null;
    }
  }

  private set(patch: Partial<NetState>): void {
    this.current = { ...this.current, ...patch };
    this.emit();
  }

  private emit(): void {
    this.onChange(this.current);
  }
}
