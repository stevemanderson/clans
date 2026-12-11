// The relay's rules (Network play 01, the rules-only slice): sessions, seats, routing and the limits that protect it.
// Plain data in, plain data out (REQ-RELAY-7): every effect — a send, a drop — comes back as data, time and
// randomness come in as arguments, and nothing here does any I/O or imports node, ws, phaser or the DOM. A later
// slice puts WebSockets in front of this file; the plan is in docs/prds/network-play.md and
// docs/prds/completed/network-play-01-relay.md. The message and limit tables at the bottom are what `npm run relay:doc`
// renders into references/documents/network-messages.md.

// ---- Sessions and seats ----

// The session ID alphabet (REQ-RELAY-1): letters without the confusable I, L and O, and digits without 0 and 1.
export const SESSION_ID_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const SESSION_ID_LENGTH = 6;

// A session holds at most four seats in total, host and joiners together (REQ-RELAY-3).
export const MAX_SEATS = 4;

// Attempts to draw a unique ID before giving up. A collision is retried (REQ-RELAY-1), but a random source that
// never changes would loop for ever, so the retry is bounded and the failure is loud.
const MAX_ID_ATTEMPTS = 100;

// ---- Limits and config ----

export interface RelayLimits {
  // The largest message a connection may send, in bytes (REQ-RELAY-5).
  maxMessageBytes: number;
  // The most messages a connection may send in any rateWindowMs window (REQ-RELAY-5).
  rateMaxMessages: number;
  rateWindowMs: number;
  // A session closes when its host has sent nothing for this long, checked when the clock ticks (REQ-RELAY-6).
  heartbeatMs: number;
}

export const DEFAULT_RELAY_LIMITS: RelayLimits = {
  maxMessageBytes: 4096,
  rateMaxMessages: 60,
  rateWindowMs: 1000,
  heartbeatMs: 15000,
};

export interface RelayConfig {
  // The origins a connection may come from, given in the relay's config (REQ-RELAY-5). An empty list refuses
  // every origin.
  allowedOrigins: readonly string[];
  // Any limit left out takes its default from DEFAULT_RELAY_LIMITS.
  limits?: Partial<RelayLimits>;
}

// The config is checked where the relay is built, and a bad value throws here with the field named, as the game's
// own config tables do.
export function validateRelayConfig(config: RelayConfig): void {
  if (config === null || typeof config !== "object") {
    throw new Error("relay: config must be an object with allowedOrigins");
  }
  // An origin that is empty or padded with whitespace can never match a real Origin header, so it would silently
  // refuse every connection it was meant to allow: rejected here rather than accepted and left to fail at runtime.
  if (
    !Array.isArray(config.allowedOrigins) ||
    config.allowedOrigins.some((origin) => typeof origin !== "string" || origin.trim().length === 0 || origin.trim() !== origin)
  ) {
    throw new Error("relay: allowedOrigins must be a list of non-empty strings with no leading or trailing whitespace");
  }
  for (const key of ["maxMessageBytes", "rateMaxMessages", "rateWindowMs", "heartbeatMs"] as const) {
    const value = config.limits?.[key];
    if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
      throw new Error(`relay: limits.${key} must be a positive whole number, got ${value}`);
    }
  }
}

// ---- The wordings the relay gives back ----

// A joiner who gives an unknown ID, a closed session's ID or one one character off a live one is all refused with
// exactly this, so a near miss never reveals that a similar session exists (REQ-RELAY-2).
export const NO_SUCH_SESSION_REASON = "No such session";
// A join that would pass four seats is refused with this and changes nothing (REQ-RELAY-3).
export const PARTY_FULL_REASON = "The party is full";
// A create or join asking for a seat count outside 1 to 4.
export const SEATS_REASON = "Seats must be 1 to 4";
// A connection that tries to create or join while it is already in a session.
export const IN_SESSION_REASON = "Already in a session";
// A host message naming a seat that is not in its own session (REQ-RELAY-4).
export const NO_SUCH_SEAT_REASON = "No such seat";
// A host message that names this instead of a seat goes once to every joiner connection (Network play 04a, REQ-SNAP-4).
export const BROADCAST_SEAT = "all";

// The two reasons a session closes, in the `sessionClosed` frame every joiner is told (REQ-RELAY-6).
export const HOST_LEFT_REASON = "The host left the session";
export const HOST_SILENT_REASON = "The host stopped sending heartbeats";

// ---- Why a connection is dropped ----

// The limit a connection broke is named in the drop reason (REQ-RELAY-5).
export const ORIGIN_DROP_REASON = "origin not allowed";
// A connection that sends anything but `close` before its `connect` has been accepted: its origin was never
// checked, so nothing it asks for is processed.
export const NOT_CONNECTED_DROP_REASON = "not connected";
// An event whose `kind` the relay does not know: `handle` always answers with an array of effects and never throws,
// so an unrecognised kind is dropped with this reason named rather than passed through or thrown at.
export const UNKNOWN_EVENT_DROP_REASON = "Unknown event";
export const SESSION_CLOSED_DROP_REASON = "session closed";
// How long a drop record stands when the dropped connection's `close` never arrives. `tick`, and the connection's
// next event, forget records older than this, so the memory a drop pins is bounded even for a client whose socket
// never closes; within the grace period the connection is ignored as any dropped one is.
export const DROP_GRACE_MS = 60000;
// A connection that has sent nothing for the heartbeat period is dropped the same way a silent host's session is
// (tick): one that created or joined no session has no other clock to expire it, and a joiner's drop frees its
// seats and tells the host, so a half-open joiner socket cannot hold a seat. The threat model allows a socket
// that never closes.
export const CONNECTION_IDLE_DROP_REASON = "connection idle past heartbeat";
// A random source that cannot draw a unique session ID within MAX_ID_ATTEMPTS attempts: essentially unreachable
// with a real source, but `handle` must still answer with effects and never throw because of what it draws.
export const SESSION_UNAVAILABLE_REASON = "Could not create a session, try again";
export function sizeDropReason(limits: RelayLimits): string {
  return `message size limit: ${limits.maxMessageBytes} bytes`;
}
// The rate limit is a *fixed* window, not a sliding one: the window starts with the connection's first event and
// holds [startMs, startMs + rateWindowMs), so a burst that straddles an edge can pass up to twice the limit. The
// reason says "fixed window" rather than "N messages per M ms", which reads as a rate a client could be held to.
export function rateDropReason(limits: RelayLimits): string {
  return `rate limit: fixed window of ${limits.rateWindowMs} ms, at most ${limits.rateMaxMessages} messages`;
}

// ---- Events in, effects out ----

// The connection events the relay is given. The socket layer turns wire frames into these; the relay itself does
// no I/O (REQ-RELAY-7). `connectionId` must be assigned by the socket layer for the socket an event arrived on,
// and never read off the wire: the core has no notion of which socket sent an event, so a client-supplied
// connectionId would let one connection act as another. `bytes` on a message is the size the size limit checks,
// measured by the socket layer.
export type RelayEvent =
  | { kind: "connect"; connectionId: string; origin: string | null }
  | { kind: "create"; connectionId: string; seats: number }
  | { kind: "join"; connectionId: string; id: string; seats: number }
  | { kind: "message"; connectionId: string; bytes: number; payload: unknown; seat?: number | typeof BROADCAST_SEAT }
  | { kind: "heartbeat"; connectionId: string }
  | { kind: "close"; connectionId: string };

// The six kinds `handle` knows. The event is untrusted wire data, so a `kind` outside this set is dropped with
// UNKNOWN_EVENT_DROP_REASON instead of reaching the switch as something the relay cannot answer for.
const RELAY_EVENT_KINDS = new Set<string>(["connect", "create", "join", "message", "heartbeat", "close"]);

// connectionId is wire data too (see the entry guard in `handle`): the socket layer assigns it and never needs
// anywhere near this many characters, so a longer one is treated as malformed rather than hashed as a Map key.
export const MAX_CONNECTION_ID_LENGTH = 128;

// The frames the relay sends. Game payloads ride untouched in `forward.payload`: the relay knows no game rules.
export type RelayFrame =
  | { type: "created"; id: string; seats: number[] }
  | { type: "joined"; seats: number[] }
  | { type: "refused"; reason: string }
  | { type: "error"; reason: string }
  | { type: "forward"; fromSeat: number | null; toSeat: number | null; payload: unknown }
  | { type: "seatFreed"; seats: number[] }
  | { type: "sessionClosed"; reason: string };

// What to do with one event: a frame to send to a connection, or a connection to drop with the reason.
export type RelayEffect = { kind: "send"; to: string; frame: RelayFrame } | { kind: "drop"; connection: string; reason: string };

interface SeatHolder {
  connectionId: string;
  host: boolean;
}

interface Session {
  id: string;
  hostConnection: string;
  // At most MAX_SEATS entries, null when the seat is free.
  seats: (SeatHolder | null)[];
  // When the host last sent anything, for the heartbeat check (REQ-RELAY-6).
  lastHostActivityMs: number;
}

// A unique session ID: SESSION_ID_LENGTH characters from the alphabet, drawn only from the injected random source
// (never a counter), retried while a live session already holds it (REQ-RELAY-1). A draw that is not a finite
// number — NaN, Infinity, or anything else a broken source returns — fails its attempt instead of building an ID
// out of `undefined` characters, which would be accepted as unique; the attempt still counts against the bound,
// so a source that never recovers ends in the error frame rather than a garbage ID.
function makeSessionId(random: () => number, isTaken: (id: string) => boolean): string {
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt++) {
    let id = "";
    let failed = false;
    for (let i = 0; i < SESSION_ID_LENGTH; i++) {
      // The source gives a number in [0, 1); a value at either end is clamped so a stray one cannot leave the alphabet.
      const roll = random();
      if (!Number.isFinite(roll)) {
        failed = true;
        break;
      }
      id += SESSION_ID_ALPHABET[Math.floor(Math.min(1 - Number.EPSILON, Math.max(0, roll)) * SESSION_ID_ALPHABET.length)];
    }
    if (!failed && !isTaken(id)) {
      return id;
    }
  }
  throw new Error(`relay: no unique session ID in ${MAX_ID_ATTEMPTS} attempts`);
}

function validSeats(seats: number): boolean {
  return Number.isInteger(seats) && seats >= 1 && seats <= MAX_SEATS;
}

// The limits a config asks for over the defaults. A limit given as `undefined` — which is what a config built from
// options that were left out looks like — keeps its default rather than switching the limit off.
function mergeLimits(overrides: Partial<RelayLimits> | undefined): RelayLimits {
  const limits: RelayLimits = { ...DEFAULT_RELAY_LIMITS };
  for (const key of Object.keys(limits) as (keyof RelayLimits)[]) {
    const value = overrides?.[key];
    if (value !== undefined) {
      limits[key] = value;
    }
  }
  return limits;
}

// The relay: sessions, seats, routing and limits, with no I/O of any kind. Events are handled one at a time, in
// the order they are called in, so the first of two racing joiners gets the last seat (REQ-RELAY-3).
export class RelayCore {
  private readonly limits: RelayLimits;
  private readonly allowedOrigins: ReadonlySet<string>;
  private readonly sessions = new Map<string, Session>();
  // connectionId to the id of the session it is in, for routing and for freeing seats when it goes.
  private readonly sessionOf = new Map<string, string>();
  // The rate window of each connection that has sent anything: when it started and how many messages it holds.
  private readonly rateWindows = new Map<string, { startMs: number; count: number }>();
  // The connections whose `connect` was accepted, and whose origin was therefore checked. Nothing else may ask for
  // anything: the socket layer hands the core whatever a client sent, so a field of an event is untrusted.
  private readonly connected = new Set<string>();
  // When each connection the relay has dropped was dropped. A drop does not close the socket, so the record
  // outlives the drop: without it a dropped client would simply get a fresh rate window and carry on from there.
  // The record is cleared at once by that connection's `close`, or once the clock is past the grace period
  // (DROP_GRACE_MS) without one — checked on every event and on every tick — so a client whose socket never
  // closes cannot pin memory for ever. After the grace period the ID is treated as a brand new connection: its
  // accepted connect went with the drop, so it can do nothing until it connects again.
  private readonly droppedAt = new Map<string, number>();
  // When each connection last sent anything `rateTrip` saw (every event, connect included). The only thing that
  // keeps a session's connections alive is its host's heartbeat (REQ-RELAY-6); a connection that connects but
  // creates or joins no session has no such clock, so `tick` uses this to drop one that has gone silent past the
  // heartbeat period, instead of holding it in `connected` and `rateWindows` for ever.
  private readonly lastSeenAt = new Map<string, number>();

  constructor(config: RelayConfig) {
    validateRelayConfig(config);
    this.limits = mergeLimits(config.limits);
    this.allowedOrigins = new Set(config.allowedOrigins);
  }

  // One connection event, the clock and the random source in; the effects out: what to send and whom to drop. This
  // always answers with an array of effects and never throws, whatever it is given. `nowMs` is the caller's own
  // clock rather than wire data, but a non-finite one would silently break every comparison against it (NaN - x
  // >= y is false everywhere), so everything but `close` is answered with nothing rather than left to misbehave
  // quietly: `close` runs whatever the clock is, because a closed connection's seats, session and records must go
  // — only the drop record that needs a time is skipped (see forget).
  handle(event: RelayEvent, nowMs: number, random: () => number): RelayEffect[] {
    // `kind` and `connectionId` are wire data too: an event that is not an object, whose `connectionId` is not a
    // string, or whose `connectionId` is longer than the socket layer ever assigns, has no connection to name and
    // returns no effects.
    const wire = event as unknown as { kind?: unknown; connectionId?: unknown } | null;
    if (
      wire === null ||
      typeof wire !== "object" ||
      typeof wire.connectionId !== "string" ||
      wire.connectionId.length > MAX_CONNECTION_ID_LENGTH
    ) {
      return [];
    }
    const connectionId = wire.connectionId as string;
    if (event.kind === "close") {
      // The connection is gone, so everything the relay remembered about it goes too, whatever the clock is: the
      // cleanup is structural, and a non-finite one must not leave a closed connection's seat or session behind.
      // The drop record is cleared after the close is handled, not before: a host closing its own session is
      // forgotten by that same close, and clearing first would leave the record behind for an ID the socket layer
      // may hand out again.
      const effects = this.removeConnection(connectionId, nowMs);
      this.droppedAt.delete(connectionId);
      return effects;
    }
    if (!Number.isFinite(nowMs)) {
      return [];
    }
    const droppedAt = this.droppedAt.get(connectionId);
    if (droppedAt !== undefined) {
      if (nowMs - droppedAt < DROP_GRACE_MS) {
        // A dropped connection is ignored, whatever it sends next, until its close arrives or the grace period ends
        // the record: it has already been told why, and letting it start over would undo the drop.
        return [];
      }
      // The grace period passed without a close: the record goes, and the ID is treated as a brand new connection.
      this.droppedAt.delete(connectionId);
    }
    // An event whose kind the relay does not know is dropped with the reason named, rather than answered with
    // undefined: only the six known kinds reach the switch below.
    const kind = wire.kind;
    if (typeof kind !== "string" || !RELAY_EVENT_KINDS.has(kind)) {
      return this.dropFor(connectionId, UNKNOWN_EVENT_DROP_REASON, nowMs);
    }
    // REQ-RELAY-5: every event a connection sends counts against its rate window, whatever it is and whether or not
    // it is in a session — a client that has joined nothing must not be able to guess IDs with join as fast as it
    // likes. `close` is the one event left out: it ends the connection, and a drop after it would say nothing.
    if (this.rateTrip(connectionId, nowMs)) {
      return this.dropFor(connectionId, rateDropReason(this.limits), nowMs);
    }
    if (event.kind === "connect") {
      return this.onConnect(event, nowMs);
    }
    // Nothing else is processed from a connection that never completed `connect`: its origin was never checked, so
    // it has no standing to create, join, send or beat. It is dropped, with the limit that was skipped named.
    if (!this.connected.has(connectionId)) {
      return this.dropFor(connectionId, NOT_CONNECTED_DROP_REASON, nowMs);
    }
    switch (event.kind) {
      case "create":
        return this.onCreate(event, nowMs, random);
      case "join":
        return this.onJoin(event);
      case "message":
        return this.onMessage(event, nowMs);
      case "heartbeat":
        return this.onHeartbeat(event, nowMs);
    }
  }

  // The clock tick: closes every live session whose host has sent nothing for the heartbeat period, tells each of
  // its joiners once, and drops the silent host's own connection, which is still open (REQ-RELAY-6). A joiner that
  // has sent nothing for the heartbeat period is dropped too, its seats freed and the host told as for any other
  // leave, so a half-open joiner socket cannot hold a seat while the host stays alive.
  // Only what a client *sends* counts as activity — a frame the relay forwards to a joiner is not activity, so a
  // joiner that only ever receives is dropped after the heartbeat period just like one that sends nothing at all.
  // Every client, joiners as well as the host, must therefore send its own heartbeat more often than heartbeatMs.
  // Drop records past the grace period go with it, so the map stays
  // bounded even when a dropped connection's `close` never arrives. A connection with no session of its own —
  // connected but never created or joined one — has no other clock, so it is dropped here too once it has sent
  // nothing for the heartbeat period, rather than held in `connected` and `rateWindows` for as long as the relay
  // runs. Like `handle`, this never throws: a non-finite `nowMs` answers with no effects instead (see `handle`).
  tick(nowMs: number): RelayEffect[] {
    if (!Number.isFinite(nowMs)) {
      return [];
    }
    for (const [connectionId, droppedAtMs] of this.droppedAt) {
      if (nowMs - droppedAtMs >= DROP_GRACE_MS) {
        this.droppedAt.delete(connectionId);
      }
    }
    const effects: RelayEffect[] = [];
    for (const session of [...this.sessions.values()]) {
      if (nowMs - session.lastHostActivityMs >= this.limits.heartbeatMs) {
        effects.push(...this.closeSession(session, HOST_SILENT_REASON, true, nowMs));
      }
    }
    for (const connectionId of [...this.connected]) {
      const sessionId = this.sessionOf.get(connectionId);
      if (sessionId !== undefined) {
        const session = this.sessions.get(sessionId);
        // The host's own silence is the session heartbeat above, which closes the session and tells every joiner —
        // more than dropping one connection could do. A joiner is held to this clock instead: a session lives on
        // its host alone (REQ-RELAY-6), but a joiner that goes silent must not hold its seat for ever.
        if (session !== undefined && session.hostConnection === connectionId) {
          continue;
        }
      }
      // A connection can be in `connected` with no last-seen entry only if a future path adds one without going
      // through `rateTrip`; then there is no record of when it was last seen, and asserting one exists would throw
      // out of `tick` and take every other session's cleanup with it. Treat it as seen now and seed the entry, so
      // the connection is held for one more heartbeat period and then expires like any other.
      const lastSeenMs = this.lastSeenAt.get(connectionId) ?? nowMs;
      this.lastSeenAt.set(connectionId, lastSeenMs);
      if (nowMs - lastSeenMs >= this.limits.heartbeatMs) {
        effects.push(...this.dropFor(connectionId, CONNECTION_IDLE_DROP_REASON, nowMs));
      }
    }
    return effects;
  }

  // The seats a live session holds, in order, or undefined when no live session has that ID. A refused join and a
  // freed seat are both visible here, so tests and the socket layer can watch the session change and not change.
  seatsOf(id: string): number[] | undefined {
    const session = this.sessions.get(id);
    return session ? session.seats.flatMap((seat, i) => (seat === null ? [] : [i])) : undefined;
  }

  // Whether the relay holds anything for this connection: an accepted connect, a session, or an open rate window —
  // nothing else. A connection the relay dropped is not in here: the drop record that ignores it is a different
  // thing (see isDropped), and both go away on its `close` or, for the record, when the grace period passes.
  // Read-only, so tests and the socket layer can watch what a refused connection left behind.
  hasConnection(connectionId: string): boolean {
    return this.connected.has(connectionId) || this.sessionOf.has(connectionId) || this.rateWindows.has(connectionId);
  }

  // Whether the relay still holds a drop record for this connection: it was dropped and neither its `close` nor the
  // grace period (DROP_GRACE_MS) has cleared the record yet. Read-only, so tests and the socket layer can watch
  // what a drop left behind and when it is forgotten.
  isDropped(connectionId: string): boolean {
    return this.droppedAt.has(connectionId);
  }

  // REQ-RELAY-5: a connection from an origin not on the list is refused, and an empty list refuses every origin.
  // The origin is wire data too: anything that is not a string on the list is refused, null included.
  private onConnect(event: Extract<RelayEvent, { kind: "connect" }>, nowMs: number): RelayEffect[] {
    const { origin, connectionId } = event;
    if (typeof origin !== "string" || !this.allowedOrigins.has(origin)) {
      // Built with dropFor so the rate window the event just opened goes with the drop: a connection refused here
      // must leave no state behind, or rateWindows grows with every refused connection for ever.
      return this.dropFor(connectionId, ORIGIN_DROP_REASON, nowMs);
    }
    this.connected.add(connectionId);
    return [];
  }

  // REQ-RELAY-1: the host creates a session and gets an ID, and claims its local seats with it.
  private onCreate(event: Extract<RelayEvent, { kind: "create" }>, nowMs: number, random: () => number): RelayEffect[] {
    if (this.sessionOf.has(event.connectionId)) {
      return [send(event.connectionId, { type: "error", reason: IN_SESSION_REASON })];
    }
    if (!validSeats(event.seats)) {
      return [send(event.connectionId, { type: "error", reason: SEATS_REASON })];
    }
    let id: string;
    try {
      id = makeSessionId(random, (taken) => this.sessions.has(taken));
    } catch {
      // The injected random source could not draw a unique ID within MAX_ID_ATTEMPTS: `handle` must still answer
      // with effects and never throw because of what it drew, so the failure becomes an error to the host instead.
      return [send(event.connectionId, { type: "error", reason: SESSION_UNAVAILABLE_REASON })];
    }
    const session: Session = {
      id,
      hostConnection: event.connectionId,
      seats: Array.from({ length: MAX_SEATS }, () => null),
      lastHostActivityMs: nowMs,
    };
    const claimed: number[] = [];
    for (let seat = 0; seat < event.seats; seat++) {
      session.seats[seat] = { connectionId: event.connectionId, host: true };
      claimed.push(seat);
    }
    this.sessions.set(id, session);
    this.sessionOf.set(event.connectionId, id);
    return [send(event.connectionId, { type: "created", id, seats: claimed })];
  }

  // REQ-RELAY-2 and REQ-RELAY-3: a joiner who gives a live ID is added and the host is told which seats it took;
  // an unknown, closed or near-miss ID is refused with NO_SUCH_SESSION_REASON, and a join that would pass four
  // seats is refused with PARTY_FULL_REASON and changes nothing. The seat count is checked before the ID is looked
  // up, so a refusal never depends on whether the ID is live (REQ-RELAY-2).
  private onJoin(event: Extract<RelayEvent, { kind: "join" }>): RelayEffect[] {
    if (this.sessionOf.has(event.connectionId)) {
      return [send(event.connectionId, { type: "refused", reason: IN_SESSION_REASON })];
    }
    if (!validSeats(event.seats)) {
      return [send(event.connectionId, { type: "refused", reason: SEATS_REASON })];
    }
    // A closed session is gone from the map, so its ID is refused exactly like an unknown one (REQ-RELAY-6). The ID
    // is wire data: anything that is not a string, or not exactly SESSION_ID_LENGTH characters long, is an unknown
    // session refused with the same wording, and is never looked up — an oversized string would otherwise be
    // hashed as a Map key on every attempt before it could fail.
    const session =
      typeof event.id === "string" && event.id.length === SESSION_ID_LENGTH ? this.sessions.get(event.id) : undefined;
    if (session === undefined) {
      return [send(event.connectionId, { type: "refused", reason: NO_SUCH_SESSION_REASON })];
    }
    const free: number[] = [];
    session.seats.forEach((seat, i) => {
      if (seat === null) {
        free.push(i);
      }
    });
    if (free.length < event.seats) {
      // All or nothing: the session is left exactly as it was (REQ-RELAY-3).
      return [send(event.connectionId, { type: "refused", reason: PARTY_FULL_REASON })];
    }
    const claimed = free.slice(0, event.seats);
    for (const seat of claimed) {
      session.seats[seat] = { connectionId: event.connectionId, host: false };
    }
    this.sessionOf.set(event.connectionId, session.id);
    return [
      send(session.hostConnection, { type: "joined", seats: claimed }),
      send(event.connectionId, { type: "joined", seats: claimed }),
    ];
  }

  // REQ-RELAY-4 and REQ-RELAY-5: the limits first, then the routing. The size limit is checked wherever a payload
  // size is known, session or not — the rate limit is applied to every event in `handle`. A host message goes to
  // the named seat's connection; a joiner's message goes only to the host, tagged with the joiner's first seat, and
  // any seat or session its message names is ignored, so a joiner can never reach another joiner or another session.
  private onMessage(event: Extract<RelayEvent, { kind: "message" }>, nowMs: number): RelayEffect[] {
    // `bytes` is measured by the socket layer and arrives as wire data, so a value that is not a finite whole
    // number of bytes is treated as over the limit: NaN and undefined compare false against every test below, and
    // a size check that can be skipped is no check at all.
    const { bytes } = event;
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0 || bytes > this.limits.maxMessageBytes) {
      return this.dropFor(event.connectionId, sizeDropReason(this.limits), nowMs);
    }
    const session = this.sessionFor(event.connectionId);
    if (session === undefined) {
      // Not in a session: nothing to route. It has still been counted and sized above (REQ-RELAY-5).
      return [];
    }
    const isHost = session.hostConnection === event.connectionId;
    if (isHost) {
      session.lastHostActivityMs = nowMs;
      // The seat the host names is wire data too. Only a real whole number may index the session: "1", [1] or 1.5
      // would slip through a range test by coercion and reach the joiner as something that is not a seat.
      const seat = event.seat;
      if (seat === BROADCAST_SEAT) {
        // One frame to each joiner connection, never one per seat a joiner holds, and nothing at all when there are no joiners. The host's own seats are
        // not destinations. A joiner cannot reach this branch: only the host's message is read for a seat.
        const joiners = [...new Set(session.seats.flatMap((holder) => (holder != null && holder.connectionId !== event.connectionId ? [holder.connectionId] : [])))];
        return joiners.map((connectionId) => send(connectionId, { type: "forward", fromSeat: null, toSeat: null, payload: event.payload }));
      }
      const named = typeof seat === "number" && Number.isInteger(seat) ? seat : null;
      const holder = named !== null && named >= 0 && named < MAX_SEATS ? session.seats[named] : null;
      // A seat the host holds itself is not a destination either: the payload would only come back to its sender.
      if (holder == null || holder.connectionId === event.connectionId) {
        // An error to the host and to nobody else, and the message goes nowhere (REQ-RELAY-4).
        return [send(event.connectionId, { type: "error", reason: NO_SUCH_SEAT_REASON })];
      }
      return [send(holder.connectionId, { type: "forward", fromSeat: null, toSeat: named, payload: event.payload })];
    }
    const firstSeat = session.seats.findIndex((seat) => seat?.connectionId === event.connectionId);
    return [send(session.hostConnection, { type: "forward", fromSeat: firstSeat, toSeat: null, payload: event.payload })];
  }

  // A heartbeat keeps its session alive, and the joiner that sends it alive with it. The host's resets the clock
  // that closes the session (REQ-RELAY-6); a joiner's needs no reset of its own — every event, heartbeat included,
  // updates the last-seen time `tick` checks (rateTrip) — so a joiner that keeps beating is kept, and one that
  // goes silent past the heartbeat period is dropped and its seats freed.
  private onHeartbeat(event: Extract<RelayEvent, { kind: "heartbeat" }>, nowMs: number): RelayEffect[] {
    const session = this.sessionFor(event.connectionId);
    if (session === undefined) {
      return [];
    }
    if (session.hostConnection === event.connectionId) {
      session.lastHostActivityMs = nowMs;
    }
    return [];
  }

  private sessionFor(connectionId: string): Session | undefined {
    const sessionId = this.sessionOf.get(connectionId);
    return sessionId === undefined ? undefined : this.sessions.get(sessionId);
  }

  // REQ-RELAY-5: true when this message breaks the rate. The window holds [startMs, startMs + rateWindowMs), so a
  // message at exactly the window's edge starts a new one; the tests pin this.
  private rateTrip(connectionId: string, nowMs: number): boolean {
    // Every event visits here, so this is also where tick's idle check (see tick) learns when a connection with
    // no session of its own last did anything.
    this.lastSeenAt.set(connectionId, nowMs);
    let current = this.rateWindows.get(connectionId);
    if (current === undefined || nowMs - current.startMs >= this.limits.rateWindowMs) {
      current = { startMs: nowMs, count: 0 };
      this.rateWindows.set(connectionId, current);
    }
    current.count += 1;
    return current.count > this.limits.rateMaxMessages;
  }

  // Frees a connection and everything it holds: its rate window, its seats and the host told of them, or the whole
  // session when it is the host's connection (REQ-RELAY-6). The session is removed at once, so its ID is refused
  // from then on and a close that arrives twice closes the session once and tells each joiner once.
  private removeConnection(connectionId: string, nowMs: number): RelayEffect[] {
    this.connected.delete(connectionId);
    this.rateWindows.delete(connectionId);
    this.lastSeenAt.delete(connectionId);
    const sessionId = this.sessionOf.get(connectionId);
    if (sessionId === undefined) {
      return [];
    }
    const session = this.sessions.get(sessionId)!;
    if (session.hostConnection === connectionId) {
      // The host asked for this one: its connection is already gone, so there is nothing to drop.
      return this.closeSession(session, HOST_LEFT_REASON, false, nowMs);
    }
    const freed: number[] = [];
    session.seats.forEach((seat, i) => {
      if (seat !== null && seat.connectionId === connectionId) {
        session.seats[i] = null;
        freed.push(i);
      }
    });
    this.sessionOf.delete(connectionId);
    // A joiner who leaves or is dropped frees its seats, and the host is told (REQ-RELAY-6).
    return freed.length > 0 ? [send(session.hostConnection, { type: "seatFreed", seats: freed })] : [];
  }

  // Closes a live session for good: out of the map, every joiner told once and dropped (REQ-RELAY-6). `dropHost`
  // is for a close the host did not ask for: its connection is still open, so it is dropped too, with the reason
  // the session closed for, instead of being left connected to a session the core has forgotten.
  private closeSession(session: Session, reason: string, dropHost: boolean, nowMs: number): RelayEffect[] {
    this.sessions.delete(session.id);
    const joiners = new Set<string>();
    for (const seat of session.seats) {
      if (seat !== null && seat.connectionId !== session.hostConnection) {
        joiners.add(seat.connectionId);
      }
    }
    const effects: RelayEffect[] = [];
    for (const connectionId of joiners) {
      this.forget(connectionId, nowMs);
      effects.push(send(connectionId, { type: "sessionClosed", reason }));
      effects.push({ kind: "drop", connection: connectionId, reason: SESSION_CLOSED_DROP_REASON });
    }
    this.forget(session.hostConnection, nowMs);
    if (dropHost) {
      effects.push({ kind: "drop", connection: session.hostConnection, reason });
    }
    return effects;
  }

  // A connection dropped for breaking a limit: what it held goes first, then the drop with the limit named, and the
  // drop is recorded with the time it happened, so whatever the connection sends is ignored until its `close`
  // arrives or the grace period (DROP_GRACE_MS) ends the record — whichever comes first.
  private dropFor(connectionId: string, reason: string, nowMs: number): RelayEffect[] {
    this.droppedAt.set(connectionId, nowMs);
    return [...this.removeConnection(connectionId, nowMs), { kind: "drop", connection: connectionId, reason }];
  }

  // Drops everything the relay holds for a connection that is being dropped rather than closed: its session link,
  // its rate window and its accepted connect, and records the drop with the time it happened. The record is left
  // standing until the connection's `close` clears it or the grace period passes — that is the point of a drop.
  // The only path that reaches here without a finite clock is a `close` handled on a non-finite one (see `handle`):
  // the record is skipped rather than stored as NaN, which no comparison could ever expire, and anything the
  // connection sends next is answered as one that never connected.
  private forget(connectionId: string, nowMs: number): void {
    this.sessionOf.delete(connectionId);
    this.rateWindows.delete(connectionId);
    this.connected.delete(connectionId);
    this.lastSeenAt.delete(connectionId);
    if (Number.isFinite(nowMs)) {
      this.droppedAt.set(connectionId, nowMs);
    }
  }
}

function send(to: string, frame: RelayFrame): RelayEffect {
  return { kind: "send", to, frame };
}

// ---- The tables the reference is rendered from ----
// REQ-RELAY-8: `npm run relay:doc` renders references/documents/network-messages.md from these, and a test fails
// when the committed file differs from what the generator would write.

export interface RelayMessageDoc {
  type: string;
  direction: "client to relay" | "relay to client";
  fields: string;
  note: string;
}

// Every message type the relay's protocol has, in the order the socket layer meets them.
export const RELAY_MESSAGE_DOCS: readonly RelayMessageDoc[] = [
  {
    type: "connect",
    direction: "client to relay",
    fields: "connectionId, origin",
    note: "A connection arrives from an origin. An origin not on the allowed list is dropped at once, and an empty list drops every origin (REQ-RELAY-5). It counts against the rate limit like every other event. Only a connection whose connect was accepted may send anything else: every other event from a connection that never connected is dropped with `not connected`. A connection that never creates or joins a session, and sends nothing for the heartbeat period, is dropped the same way a silent host's session is, so a socket that only ever connects cannot hold memory for ever.",
  },
  {
    type: "create",
    direction: "client to relay",
    fields: "connectionId, seats",
    note: `The host asks for a session and claims its local seats (1 to 4). Answers with created, or with an \`error\` — never a \`refused\` — for a seat count outside 1 to 4 (${SEATS_REASON}), a connection already in a session (${IN_SESSION_REASON}), or a random source that cannot draw a unique ID within the attempt limit (${SESSION_UNAVAILABLE_REASON}) instead of throwing. A drawn ID that a live session already holds is retried (REQ-RELAY-1). Every event from a connection counts against its rate limit, create included (REQ-RELAY-5).`,
  },
  {
    type: "join",
    direction: "client to relay",
    fields: "connectionId, id, seats",
    note: "A joiner asks to join the session id and claims its seats (1 to 4). Answers with joined, or refused (REQ-RELAY-2, REQ-RELAY-3). The seat count is checked before the ID is looked up, so a refusal never depends on whether the ID is live. An id that is not a string, or not exactly the session ID length, is an unknown session and is never looked up.",
  },
  {
    type: "message",
    direction: "client to relay",
    fields: "connectionId, bytes, payload, seat (host only)",
    note: "A game payload, forwarded untouched. The host names the seat the payload goes to, which must be a seat held by another connection; a joiner's seat is ignored and its message goes only to the host (REQ-RELAY-4). A host message that names the seat \"all\" goes once to each joiner connection and to nobody when there are none (REQ-SNAP-4). bytes must be the raw UTF-8 wire frame's size in bytes, measured by the socket layer before it parses the frame, session or not: a value that is not a finite non-negative number is dropped for size, and a seat that is not a whole number is No such seat. The socket layer must apply the size limit to every frame, not only to message: create, join and close all carry client-controlled strings too.",
  },
  {
    type: "heartbeat",
    direction: "client to relay",
    fields: "connectionId",
    note: `Keeps the session alive, and the joiner that sends it alive with it. Only what a client sends counts as activity, so the host must send one within the heartbeat period or the session closes, and a joiner that sends nothing for the heartbeat period is dropped and its seats freed, the host told, so a half-open joiner socket cannot hold a seat (REQ-RELAY-6). A joiner that only ever receives forwarded frames is dropped just the same: every client, joiners as well as the host, must send its own heartbeat more often than the heartbeat period. Every heartbeat counts against the rate limit whether or not the connection is in a session (REQ-RELAY-5).`,
  },
  {
    type: "close",
    direction: "client to relay",
    fields: "connectionId",
    note: "The connection is gone. A joiner's seats are freed and the host is told with seatFreed; the host's closes the session (REQ-RELAY-6).",
  },
  {
    type: "created",
    direction: "relay to client",
    fields: "id, seats",
    note: "To the host: the session ID and the seats the host holds.",
  },
  {
    type: "joined",
    direction: "relay to client",
    fields: "seats",
    note: "To the host and to the joiner: the seats the joiner took (REQ-RELAY-2).",
  },
  {
    type: "refused",
    direction: "relay to client",
    fields: "reason",
    note: `Only a \`join\` is ever refused: ${NO_SUCH_SESSION_REASON} (unknown, closed or near-miss ID), ${PARTY_FULL_REASON}, ${SEATS_REASON} or ${IN_SESSION_REASON}. Every other bad request comes back as an \`error\`.`,
  },
  {
    type: "error",
    direction: "relay to client",
    fields: "reason",
    note: `A \`create\` with a seat count outside 1 to 4 (${SEATS_REASON}), a create from a connection already in a session (${IN_SESSION_REASON}), a create whose random source cannot draw a unique ID (${SESSION_UNAVAILABLE_REASON}), or a host message naming a seat that is not in its session or one the host holds itself (${NO_SUCH_SEAT_REASON}). Only a \`join\` is refused; every other bad request is an error to the client that made it, and a message to a bad seat goes to nobody (REQ-RELAY-4).`,
  },
  {
    type: "forward",
    direction: "relay to client",
    fields: "fromSeat, toSeat, payload",
    note: "A forwarded payload, untouched. fromSeat tags a joiner's message to the host with the joiner's first seat; toSeat names the joiner's seat for a host message, and is null for a host message to all (REQ-RELAY-4, REQ-SNAP-4).",
  },
  {
    type: "seatFreed",
    direction: "relay to client",
    fields: "seats",
    note: "A joiner left or was dropped and its seats are free. Sent to the host (REQ-RELAY-6).",
  },
  {
    type: "sessionClosed",
    direction: "relay to client",
    fields: "reason",
    note: `The session is closed (${HOST_LEFT_REASON} or ${HOST_SILENT_REASON}). Sent to every joiner, who is dropped after it. A session closed for a silent host drops that host's connection too, with ${HOST_SILENT_REASON} (REQ-RELAY-6).`,
  },
];