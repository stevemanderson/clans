// Checks for the relay core (Network play 01, rules-only slice, REQ-RELAY-1..8). Run with `npm test`.
// The core is pure data in / data out, so this suite drives it with a fake clock (the nowMs argument) and a
// fake random source, never waiting on real time.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CONNECTION_IDLE_DROP_REASON,
  DEFAULT_RELAY_LIMITS,
  DROP_GRACE_MS,
  MAX_CONNECTION_ID_LENGTH,
  NOT_CONNECTED_DROP_REASON,
  NO_SUCH_SEAT_REASON,
  ORIGIN_DROP_REASON,
  type RelayConfig,
  RelayCore,
  type RelayEffect,
  type RelayEvent,
  type RelayFrame,
  type RelayLimits,
  SESSION_ID_ALPHABET,
  SESSION_ID_LENGTH,
  SESSION_UNAVAILABLE_REASON,
  UNKNOWN_EVENT_DROP_REASON,
  rateDropReason,
  sizeDropReason,
  validateRelayConfig,
} from "../src/relay/core";
import { renderRelayDoc } from "../src/relay/relay-doc";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) {
    failures++;
    console.log(`FAIL ${name}${detail ? ` -- ${detail}` : ""}`);
  }
}

const ORIGIN = "https://clans.arbres.home";
function makeRelay(origins: readonly string[] = [ORIGIN], limits?: Partial<RelayLimits>): RelayCore {
  return new RelayCore({ allowedOrigins: origins, limits });
}
// Every connection connects first, from an allowed origin: a connection whose connect was never accepted may send
// nothing but close, so a test that skips this is testing the refusal instead of what it means to test.
function connect(relay: RelayCore, connectionId: string, nowMs = 0): void {
  const refused = relay.handle({ kind: "connect", connectionId, origin: ORIGIN }, nowMs);
  check(`connect ${connectionId} accepted`, refused.length === 0, JSON.stringify(refused));
}
function frames(effects: RelayEffect[], to: string): RelayFrame[] {
  return effects.flatMap((e) => (e.kind === "send" && e.to === to ? [e.frame] : []));
}
function dropList(effects: RelayEffect[]): { connection: string; reason: string }[] {
  return effects.flatMap((e) => (e.kind === "drop" ? [{ connection: e.connection, reason: e.reason }] : []));
}
function refusal(effects: RelayEffect[], to: string): string | undefined {
  return frames(effects, to).flatMap((f) => (f.type === "refused" ? [f.reason] : []))[0];
}
function errorReason(effects: RelayEffect[], to: string): string | undefined {
  return frames(effects, to).flatMap((f) => (f.type === "error" ? [f.reason] : []))[0];
}
function createdId(effects: RelayEffect[]): string {
  return effects.flatMap((e) => (e.kind === "send" && e.frame.type === "created" ? [e.frame.id] : []))[0] ?? "";
}
// A random source that walks the alphabet so each drawn ID is unique: char k comes from roll k/31.
function alphabetRandom(startIndex = 0): () => number {
  let i = startIndex;
  return () => {
    const roll = ((i % SESSION_ID_ALPHABET.length) + 0.5) / SESSION_ID_ALPHABET.length;
    i++;
    return roll;
  };
}

// REQ-RELAY-1: 6 chars from the alphabet, drawn only from the injected source, unique, collision retried.
{
  const relay = makeRelay();
  connect(relay, "h1");
  const id = createdId(relay.handle({ kind: "create", connectionId: "h1", seats: 1 }, 0, () => 0.5));
  check("R1 length", id.length === SESSION_ID_LENGTH, id);
  check("R1 alphabet", [...id].every((c) => SESSION_ID_ALPHABET.includes(c)), id);
  check("R1 from source not counter", id === "SSSSSS", id);
  // A source that repeats one ID then moves on: forces a retry and still yields a unique ID.
  let n = 0;
  const repeat = () => {
    n++;
    return n <= 12 ? 0 : 0.5;
  };
  const r2 = makeRelay();
  connect(r2, "a");
  connect(r2, "b");
  const a = createdId(r2.handle({ kind: "create", connectionId: "a", seats: 1 }, 0, repeat));
  const b = createdId(r2.handle({ kind: "create", connectionId: "b", seats: 1 }, 0, repeat));
  check("R1 collision retried", a === "AAAAAA" && b === "SSSSSS" && a !== b, `${a}/${b}`);
  check("R1 both live", r2.seatsOf(a) !== undefined && r2.seatsOf(b) !== undefined);
  // A source that never changes would loop forever; the retry is bounded, and `handle` still never throws because
  // of what it drew — the failure comes back as an error to the host instead.
  const r3 = makeRelay();
  connect(r3, "a");
  connect(r3, "b");
  r3.handle({ kind: "create", connectionId: "a", seats: 1 }, 0, () => 0.5);
  let threw = false;
  let out: RelayEffect[] = [];
  try {
    out = r3.handle({ kind: "create", connectionId: "b", seats: 1 }, 0, () => 0.5);
  } catch {
    threw = true;
  }
  check("R1 constant source does not throw", !threw);
  check("R1 constant source answers with error", errorReason(out, "b") === SESSION_UNAVAILABLE_REASON, JSON.stringify(out));
}

// REQ-RELAY-2: joiner added, host told seats; unknown, closed and near-miss IDs all give exactly "No such session".
{
  const relay = makeRelay();
  connect(relay, "h");
  connect(relay, "j");
  connect(relay, "z");
  const id = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  const joined = relay.handle({ kind: "join", connectionId: "j", id, seats: 1 }, 1);
  check("R2 host told seats", frames(joined, "h").some((f) => f.type === "joined" && f.seats.join(",") === "1"));
  check("R2 joiner told seats", frames(joined, "j").some((f) => f.type === "joined" && f.seats.join(",") === "1"));
  check("R2 seat held", relay.seatsOf(id)?.join(",") === "0,1");
  check("R2 unknown id", refusal(relay.handle({ kind: "join", connectionId: "z", id: "ZZZZZZ", seats: 1 }, 2), "z") === "No such session");
  const near = id.slice(0, 5) + (id[5] === "A" ? "B" : "A");
  check("R2 near-miss id", refusal(relay.handle({ kind: "join", connectionId: "z", id: near, seats: 1 }, 3), "z") === "No such session");
  check("R2 near-miss hides live session", relay.seatsOf(id)?.join(",") === "0,1");
  relay.handle({ kind: "close", connectionId: "h" }, 4);
  check("R2 closed id", refusal(relay.handle({ kind: "join", connectionId: "z", id, seats: 1 }, 5), "z") === "No such session");
  // A refusal that depends on the seat count must not depend on the ID either, or a bad count would confirm a live one.
  const leak = makeRelay();
  for (const id2 of ["h", "x", "y", "z", "x2", "y2"]) connect(leak, id2);
  const idL = createdId(leak.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  const nearL = idL.slice(0, 5) + (idL[5] === "A" ? "B" : "A");
  const liveAnswer = refusal(leak.handle({ kind: "join", connectionId: "x", id: idL, seats: 0 }, 1), "x");
  const unknownAnswer = refusal(leak.handle({ kind: "join", connectionId: "y", id: "ZZZZZZ", seats: 0 }, 2), "y");
  const nearAnswer = refusal(leak.handle({ kind: "join", connectionId: "z", id: nearL, seats: 0 }, 3), "z");
  check("R2 bad seat count same answer everywhere", liveAnswer === unknownAnswer && unknownAnswer === nearAnswer && liveAnswer === "Seats must be 1 to 4", `${liveAnswer}/${unknownAnswer}/${nearAnswer}`);
  check("R2 five seats same answer everywhere", refusal(leak.handle({ kind: "join", connectionId: "x2", id: idL, seats: 5 }, 4), "x2") === refusal(leak.handle({ kind: "join", connectionId: "y2", id: "ZZZZZZ", seats: 5 }, 5), "y2"));
  check("R2 refused joins change nothing", leak.seatsOf(idL)?.join(",") === "0", leak.seatsOf(idL)?.join(","));
  // An ID that is not a string at all is an unknown session, refused with the same wording as one that never was.
  check("R2 non-string id", refusal(leak.handle({ kind: "join", connectionId: "x2", id: 42 as unknown as string, seats: 1 }, 6), "x2") === "No such session");
  // An id of the wrong length is refused the same way, and without ever being looked up — a huge string must not
  // reach the session Map as a key (IMPORTANT finding: onJoin id length bound).
  const oversized = "A".repeat(8 * 1024 * 1024);
  check("R2 oversized id refused", refusal(leak.handle({ kind: "join", connectionId: "y2", id: oversized, seats: 1 }, 7), "y2") === "No such session");
  check("R2 one-char-short id refused", refusal(leak.handle({ kind: "join", connectionId: "x2", id: idL.slice(0, 5), seats: 1 }, 8), "x2") === "No such session");
}

// REQ-RELAY-3: at most 4 seats; host claims local seats at create; join passing four refused and changes nothing; race gives last seat to first caller.
{
  const relay = makeRelay();
  const rnd = alphabetRandom();
  connect(relay, "h");
  const id = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 2 }, 0, rnd));
  connect(relay, "j1");
  connect(relay, "j2");
  connect(relay, "j3");
  connect(relay, "j4");
  connect(relay, "j5");
  relay.handle({ kind: "join", connectionId: "j1", id, seats: 1 }, 1);
  const refused = relay.handle({ kind: "join", connectionId: "j2", id, seats: 2 }, 2);
  check("R3 over-cap refused", refusal(refused, "j2") === "The party is full");
  check("R3 refused changes nothing", relay.seatsOf(id)?.join(",") === "0,1,2", relay.seatsOf(id)?.join(","));
  relay.handle({ kind: "join", connectionId: "j3", id, seats: 1 }, 3);
  const race = relay.handle({ kind: "join", connectionId: "j4", id, seats: 1 }, 4);
  check("R3 second racer refused", refusal(race, "j4") === "The party is full");
  check("R3 first racer kept last seat", relay.seatsOf(id)?.join(",") === "0,1,2,3");
  check("R3 five seats refused", refusal(relay.handle({ kind: "join", connectionId: "j5", id, seats: 5 }, 5), "j5") === "Seats must be 1 to 4");
}

// REQ-RELAY-4: host message to named seat; joiner message only to host tagged with first seat; no cross joiner/session; bad seat -> error to host only.
{
  const relay = makeRelay();
  const rnd = alphabetRandom();
  for (const id of ["h", "h2", "j1", "k1"]) connect(relay, id);
  const idA = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  relay.handle({ kind: "join", connectionId: "j1", id: idA, seats: 1 }, 1);
  const idB = createdId(relay.handle({ kind: "create", connectionId: "h2", seats: 1 }, 2, rnd));
  relay.handle({ kind: "join", connectionId: "k1", id: idB, seats: 1 }, 3);
  const hostToSeat = relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: { n: 1 }, seat: 1 }, 4);
  const fw = frames(hostToSeat, "j1").flatMap((f) => (f.type === "forward" ? [f] : []));
  check("R4 host->seat reaches named seat", fw.length === 1 && fw[0].toSeat === 1 && JSON.stringify(fw[0].payload) === '{"n":1}');
  check("R4 host msg nobody else", frames(hostToSeat, "h").length === 0 && frames(hostToSeat, "h2").length === 0 && frames(hostToSeat, "k1").length === 0);
  const joinerToHost = relay.handle({ kind: "message", connectionId: "j1", bytes: 10, payload: { c: 2 } }, 5);
  check("R4 joiner->host tagged first seat", frames(joinerToHost, "h").some((f) => f.type === "forward" && f.fromSeat === 1));
  check("R4 joiner msg no one else", frames(joinerToHost, "j1").length === 0 && frames(joinerToHost, "h2").length === 0 && frames(joinerToHost, "k1").length === 0);
  // The PRD's edge case names a seat and an ID from session B; onMessage reads neither off a top-level field, so
  // this would still have to pass even if a later refactor started routing on one.
  const sneak = relay.handle(
    { kind: "message", connectionId: "j1", bytes: 10, payload: { sessionId: idB, seat: 1 }, seat: 1, id: idB, to: 1, session: idB } as unknown as RelayEvent,
    6,
  );
  check("R4 joiner never reaches other session", frames(sneak, "h2").length === 0 && frames(sneak, "k1").length === 0);
  check("R4 joiner never reaches other joiner", frames(sneak, "j1").length === 0);
  check("R4 sneak still reaches own host", frames(sneak, "h").length === 1);
  const freeSeat = relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: 2 }, 7);
  check("R4 free seat error to host only", errorReason(freeSeat, "h") === "No such seat" && frames(freeSeat, "j1").length === 0 && frames(freeSeat, "h2").length === 0 && frames(freeSeat, "k1").length === 0);
  check("R4 out-of-range seat error", errorReason(relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: 9 }, 8), "h") === "No such seat");
  check("R4 no seat error", errorReason(relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {} }, 9), "h") === "No such seat");
  // A seat the host holds itself is not a destination: the payload would only come back to its sender.
  const own = makeRelay();
  connect(own, "h");
  connect(own, "j1");
  const idO = createdId(own.handle({ kind: "create", connectionId: "h", seats: 3 }, 0, alphabetRandom()));
  own.handle({ kind: "join", connectionId: "j1", id: idO, seats: 1 }, 1);
  const echo = own.handle({ kind: "message", connectionId: "h", bytes: 10, payload: { echo: true }, seat: 2 }, 2);
  check("R4 host's own seat refused", errorReason(echo, "h") === "No such seat" && frames(echo, "h").every((f) => f.type === "error"));
  check("R4 host's own seat reaches nobody", frames(echo, "j1").length === 0);
  check("R4 joiner seat still reachable", frames(own.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: 3 }, 3), "j1").length === 1);
}

// REQ-RELAY-5: size, rate and origin limits; drop names the limit; empty origin list refuses all; window edge starts new window.
{
  const relay = makeRelay(["https://only.example"]);
  const badOrigin = dropList(relay.handle({ kind: "connect", connectionId: "c", origin: "https://evil.example" }, 0));
  check("R5 bad origin dropped", badOrigin.length === 1 && badOrigin[0].connection === "c" && badOrigin[0].reason === "origin not allowed");
  check("R5 no origin refused", dropList(relay.handle({ kind: "connect", connectionId: "c2", origin: null }, 0)).length === 1);
  check("R5 allowed origin passes", relay.handle({ kind: "connect", connectionId: "c3", origin: "https://only.example" }, 0).length === 0);
  const none = makeRelay([]);
  check("R5 empty list refuses all", dropList(none.handle({ kind: "connect", connectionId: "c", origin: ORIGIN }, 0)).length === 1 && dropList(none.handle({ kind: "connect", connectionId: "d", origin: null }, 0)).length === 1);

  const sized = makeRelay();
  connect(sized, "h");
  connect(sized, "j");
  const id = createdId(sized.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  sized.handle({ kind: "join", connectionId: "j", id, seats: 1 }, 1);
  const big = dropList(sized.handle({ kind: "message", connectionId: "j", bytes: 4097, payload: {} }, 2));
  check("R5 oversized drop names size limit", big.length === 1 && big[0].reason === sizeDropReason(DEFAULT_RELAY_LIMITS), big.map((d) => d.reason).join(";"));
  const sized2 = makeRelay();
  connect(sized2, "h");
  connect(sized2, "j");
  const id2 = createdId(sized2.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  sized2.handle({ kind: "join", connectionId: "j", id: id2, seats: 1 }, 1);
  check("R5 exactly-limit allowed", dropList(sized2.handle({ kind: "message", connectionId: "j", bytes: 4096, payload: {} }, 2)).length === 0);

  const flood = makeRelay();
  connect(flood, "h");
  connect(flood, "j");
  const idf = createdId(flood.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  // Every event counts, the connect and the join included, so 58 messages fill the window of 60 (REQ-RELAY-5).
  flood.handle({ kind: "join", connectionId: "j", id: idf, seats: 1 }, 0);
  let flooded = 0;
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages - 2; i++) flooded += dropList(flood.handle({ kind: "message", connectionId: "j", bytes: 1, payload: i }, 0)).length;
  check("R5 60 events in window pass", flooded === 0);
  const over = dropList(flood.handle({ kind: "message", connectionId: "j", bytes: 1, payload: 60 }, 999));
  check("R5 61st event drop names rate limit", over.length === 1 && over[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS));

  const edge = makeRelay();
  connect(edge, "h");
  connect(edge, "j");
  const ide = createdId(edge.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  edge.handle({ kind: "join", connectionId: "j", id: ide, seats: 1 }, 0);
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages - 2; i++) edge.handle({ kind: "message", connectionId: "j", bytes: 1, payload: i }, 0);
  const atEdge = edge.handle({ kind: "message", connectionId: "j", bytes: 1, payload: 60 }, 1000);
  check("R5 window edge starts new window", dropList(atEdge).length === 0 && frames(atEdge, "h").length === 1);
}

// REQ-RELAY-5 again: the limits reach every connection, not only the ones that have joined a session.
{
  // A client guessing IDs: join is refused every time and still counts, so a flood of them is dropped.
  const guesser = makeRelay();
  connect(guesser, "g");
  const guessed: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    guessed.push(...guesser.handle({ kind: "join", connectionId: "g", id: "AAAAAA", seats: 1 }, 0));
  }
  const gDrops = dropList(guessed);
  check("R5 join flood dropped with rate reason", gDrops.length === 1 && gDrops[0].connection === "g" && gDrops[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(gDrops));

  // A connection in no session at all: its messages are still limited, and dropped for the rate.
  const silent = makeRelay();
  connect(silent, "n");
  const loose: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    loose.push(...silent.handle({ kind: "message", connectionId: "n", bytes: 1, payload: i }, 0));
  }
  const nDrops = dropList(loose);
  check("R5 sessionless message flood dropped", nDrops.length === 1 && nDrops[0].connection === "n" && nDrops[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(nDrops));

  // create and heartbeat are limited too.
  const maker = makeRelay();
  connect(maker, "c");
  const made: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    made.push(...maker.handle({ kind: "create", connectionId: "c", seats: 1 }, 0, () => 0.5));
  }
  check("R5 create flood dropped", dropList(made).length === 1 && dropList(made)[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS));
  const beater = makeRelay();
  connect(beater, "b");
  const beaten: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    beaten.push(...beater.handle({ kind: "heartbeat", connectionId: "b" }, 0));
  }
  check("R5 sessionless heartbeat flood dropped", dropList(beaten).length === 1 && dropList(beaten)[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS));

  // The size limit reaches a message from a connection in no session.
  const oversized = makeRelay();
  connect(oversized, "n");
  const big = dropList(oversized.handle({ kind: "message", connectionId: "n", bytes: 4097, payload: {} }, 0));
  check("R5 oversized sessionless message dropped", big.length === 1 && big[0].reason === sizeDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(big));

  // A limit given as undefined keeps its default rather than switching itself off.
  const undef = new RelayCore({ allowedOrigins: [ORIGIN], limits: { maxMessageBytes: undefined, heartbeatMs: undefined } });
  connect(undef, "h");
  connect(undef, "j");
  const idU = createdId(undef.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  undef.handle({ kind: "join", connectionId: "j", id: idU, seats: 1 }, 0);
  check("R5 undefined limit not over size", dropList(undef.handle({ kind: "message", connectionId: "j", bytes: DEFAULT_RELAY_LIMITS.maxMessageBytes, payload: {} }, 1)).length === 0);
  const bigU = dropList(undef.handle({ kind: "message", connectionId: "j", bytes: DEFAULT_RELAY_LIMITS.maxMessageBytes + 1, payload: {} }, 2));
  check("R5 undefined limit keeps default size", bigU.length === 1 && bigU[0].reason === sizeDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(bigU));
  check("R5 undefined heartbeat keeps default", undef.tick(DEFAULT_RELAY_LIMITS.heartbeatMs).length > 0);
}

// REQ-RELAY-6: close on host connection close or host silence past heartbeat; joiners told and dropped; ID then refused; joiner leaving frees seats and tells host.
{
  const relay = makeRelay();
  const rnd = alphabetRandom();
  for (const id of ["h", "j1", "j2", "j3"]) connect(relay, id);
  const id = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  relay.handle({ kind: "join", connectionId: "j1", id, seats: 1 }, 1);
  relay.handle({ kind: "join", connectionId: "j2", id, seats: 1 }, 2);
  const closed = relay.handle({ kind: "close", connectionId: "h" }, 3);
  check("R6 joiners told closed", ["j1", "j2"].every((to) => frames(closed, to).some((f) => f.type === "sessionClosed" && f.reason === "The host left the session")));
  check("R6 joiners dropped", ["j1", "j2"].every((to) => dropList(closed).some((d) => d.connection === to && d.reason === "session closed")));
  check("R6 host close drops nothing", !dropList(closed).some((d) => d.connection === "h"));
  check("R6 closes once", relay.handle({ kind: "close", connectionId: "h" }, 4).length === 0);
  check("R6 joiner close after close quiet", relay.handle({ kind: "close", connectionId: "j1" }, 5).length === 0);
  check("R6 id refused after close", refusal(relay.handle({ kind: "join", connectionId: "j3", id, seats: 1 }, 6), "j3") === "No such session");

  const leaver = makeRelay();
  for (const id of ["h", "j1", "j2", "j3"]) connect(leaver, id);
  const idl = createdId(leaver.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  leaver.handle({ kind: "join", connectionId: "j1", id: idl, seats: 1 }, 1);
  leaver.handle({ kind: "join", connectionId: "j2", id: idl, seats: 1 }, 2);
  const left = leaver.handle({ kind: "close", connectionId: "j1" }, 3);
  check("R6 joiner leaves frees seats", leaver.seatsOf(idl)?.join(",") === "0,2", leaver.seatsOf(idl)?.join(","));
  check("R6 host told seats freed", frames(left, "h").some((f) => f.type === "seatFreed" && f.seats.join(",") === "1"));
  leaver.handle({ kind: "join", connectionId: "j3", id: idl, seats: 1 }, 4);
  check("R6 freed seat retakeable", leaver.seatsOf(idl)?.join(",") === "0,1,2", leaver.seatsOf(idl)?.join(","));

  const silent = makeRelay();
  connect(silent, "h");
  connect(silent, "j1");
  const ids = createdId(silent.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  silent.handle({ kind: "join", connectionId: "j1", id: ids, seats: 1 }, 1);
  check("R6 open just before heartbeat", silent.tick(14999).length === 0);
  const bySilence = silent.tick(15000);
  check("R6 silence past heartbeat closes", frames(bySilence, "j1").some((f) => f.type === "sessionClosed" && f.reason === "The host stopped sending heartbeats") && dropList(bySilence).some((d) => d.connection === "j1"));
  // The silent host is still connected, so its connection is dropped too rather than left pointing at a session the core has forgotten.
  const hostDrop = dropList(bySilence).find((d) => d.connection === "h");
  check("R6 silent host dropped", hostDrop !== undefined && hostDrop.reason === "The host stopped sending heartbeats", JSON.stringify(dropList(bySilence)));
  check("R6 heartbeat default 15000", DEFAULT_RELAY_LIMITS.heartbeatMs === 15000);

  const beating = makeRelay();
  connect(beating, "h");
  connect(beating, "j1");
  const idb = createdId(beating.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  beating.handle({ kind: "join", connectionId: "j1", id: idb, seats: 1 }, 1);
  beating.handle({ kind: "heartbeat", connectionId: "h" }, 14000);
  check("R6 heartbeat keeps open", beating.tick(14000 + 14999).length === 0);
  check("R6 still closes after last beat", beating.tick(14000 + 15000).length > 0);
}

// Every field of every event is untrusted wire data: the socket layer passes on whatever a client sent, so a field
// of the wrong type or value is refused or dropped, never indexed with, compared as-is or passed through.

// A drop is not a close. Until the socket closes, every later event from that connection is ignored, so a flooder
// cannot simply get a fresh rate window and carry on guessing IDs.
{
  const relay = makeRelay();
  connect(relay, "h");
  const live = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, alphabetRandom()));
  connect(relay, "g");
  const flooding: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    flooding.push(...relay.handle({ kind: "join", connectionId: "g", id: "ZZZZZZ", seats: 1 }, 0));
  }
  const drops = dropList(flooding);
  check("W1 flood dropped once", drops.length === 1 && drops[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(drops));
  // The socket has not closed and the client keeps going, now at a live ID: nothing at all comes back.
  const after: RelayEffect[] = [];
  for (let i = 0; i < 60; i++) after.push(...relay.handle({ kind: "join", connectionId: "g", id: live, seats: 1 }, 1));
  check("W1 dropped connection ignored", after.length === 0, JSON.stringify(after));
  check("W1 dropped connection joined nothing", relay.seatsOf(live)?.join(",") === "0", relay.seatsOf(live)?.join(","));
  check("W1 dropped connection holds nothing", !relay.hasConnection("g"));
  // Its close is the last word: it clears the record, and the ID is usable again.
  check("W1 close after drop quiet", relay.handle({ kind: "close", connectionId: "g" }, 2).length === 0);
  check("W1 close clears the record", !relay.hasConnection("g"));
  const reopen = relay.handle({ kind: "connect", connectionId: "g", origin: ORIGIN }, 3);
  check("W1 reopened connection accepted", reopen.length === 0, JSON.stringify(reopen));
  const again = createdId(relay.handle({ kind: "create", connectionId: "g", seats: 1 }, 3, () => 0.5));
  check("W1 connection usable after close", again.length === SESSION_ID_LENGTH, again);
}

// A connection may send nothing but close until its connect has been accepted, so a refused origin gets nothing.
{
  const relay = makeRelay();
  const refused = dropList(relay.handle({ kind: "connect", connectionId: "bad", origin: "https://evil.example" }, 0));
  check("W2 refused origin dropped", refused.length === 1 && refused[0].reason === ORIGIN_DROP_REASON, JSON.stringify(refused));
  const asked: RelayEffect[] = [
    ...relay.handle({ kind: "create", connectionId: "bad", seats: 1 }, 1, () => 0.5),
    ...relay.handle({ kind: "join", connectionId: "bad", id: "AAAAAA", seats: 1 }, 2),
    ...relay.handle({ kind: "message", connectionId: "bad", bytes: 1, payload: {} }, 3),
  ];
  check("W2 refused connection can do nothing", asked.length === 0, JSON.stringify(asked));
  check("W2 refused connection holds nothing", !relay.hasConnection("bad"));

  // A connection that skips connect is dropped with the limit that was skipped named, and creates nothing.
  const skipper = makeRelay();
  const skippedCreate: RelayEffect[] = skipper.handle({ kind: "create", connectionId: "s", seats: 1 }, 0, () => 0.5);
  const skip = dropList(skippedCreate);
  check("W2 skipping connect dropped", skip.length === 1 && skip[0].reason === NOT_CONNECTED_DROP_REASON, JSON.stringify(skip));
  check("W2 skipping connect creates no session", createdId(skippedCreate) === "" && frames(skippedCreate, "s").length === 0, JSON.stringify(skippedCreate));
  const ignored = dropList(skipper.handle({ kind: "join", connectionId: "s", id: "AAAAAA", seats: 1 }, 1));
  check("W2 skipped connection ignored after its drop", ignored.length === 0, JSON.stringify(ignored));

  // The same for a message and a heartbeat; close is the one event that needs no connect.
  const noSession = makeRelay();
  const skippedMessage = dropList(noSession.handle({ kind: "message", connectionId: "m", bytes: 1, payload: {} }, 0));
  check("W2 message without connect dropped", skippedMessage.length === 1 && skippedMessage[0].reason === NOT_CONNECTED_DROP_REASON, JSON.stringify(skippedMessage));
  const skippedBeat = dropList(noSession.handle({ kind: "heartbeat", connectionId: "k" }, 0));
  check("W2 heartbeat without connect dropped", skippedBeat.length === 1 && skippedBeat[0].reason === NOT_CONNECTED_DROP_REASON, JSON.stringify(skippedBeat));
  check("W2 close without connect quiet", noSession.handle({ kind: "close", connectionId: "m" }, 1).length === 0);
}

// A refused connection leaves nothing behind: the rate window its event opened goes with the drop, or the map of
// windows grows with every refused connection for ever.
{
  const relay = makeRelay(["https://only.example"]);
  relay.handle({ kind: "connect", connectionId: "c", origin: "https://evil.example" }, 0);
  check("W3 refused origin leaves no state", !relay.hasConnection("c"));
  relay.handle({ kind: "connect", connectionId: "ok", origin: "https://only.example" }, 0);
  check("W3 allowed origin keeps its connection", relay.hasConnection("ok"));

  const flooder = makeRelay(["https://only.example"]);
  const refusals: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 2; i++) {
    refusals.push(...flooder.handle({ kind: "connect", connectionId: "f", origin: "https://evil.example" }, 0));
  }
  const refusedDrops = dropList(refusals);
  check("W3 flood of refused connects dropped once", refusedDrops.length === 1 && refusedDrops[0].reason === ORIGIN_DROP_REASON, JSON.stringify(refusedDrops));
  check("W3 refused flood holds no window", !flooder.hasConnection("f"));
}

// The host's seat is wire data: only a whole number may index the session, so a value that would slip through a
// range test by coercion is the same refusal as a seat that is free.
{
  const relay = makeRelay();
  connect(relay, "h");
  connect(relay, "j1");
  const id = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, alphabetRandom()));
  relay.handle({ kind: "join", connectionId: "j1", id, seats: 1 }, 1);
  const bad: unknown[] = ["1", "0", 1.5, -1, 4, NaN, null, [1], undefined];
  for (const seat of bad) {
    const label = typeof seat === "number" ? String(seat) : JSON.stringify(seat) ?? String(seat);
    const out = relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: seat as number | undefined }, 2);
    check(`W4 seat ${label} refused`, errorReason(out, "h") === NO_SUCH_SEAT_REASON, JSON.stringify(frames(out, "h")));
    check(`W4 seat ${label} delivers nothing`, frames(out, "j1").length === 0 && dropList(out).length === 0, JSON.stringify(out));
  }
  check("W4 session untouched", relay.seatsOf(id)?.join(",") === "0,1", relay.seatsOf(id)?.join(","));
}

// A byte count that is not a finite non-negative number is over the size limit: NaN and undefined compare false
// against every test, so a check that can be skipped is no check at all.
{
  const bad: unknown[] = [NaN, undefined, -1, Infinity, -Infinity, "10", null];
  for (const bytes of bad) {
    const relay = makeRelay();
    connect(relay, "h");
    connect(relay, "j");
    const id = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
    relay.handle({ kind: "join", connectionId: "j", id, seats: 1 }, 1);
    const out = dropList(relay.handle({ kind: "message", connectionId: "j", bytes: bytes as number, payload: {} }, 2));
    check(`W5 bytes ${String(bytes)} dropped for size`, out.length === 1 && out[0].reason === sizeDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(out));
    check(`W5 bytes ${String(bytes)} frees its seats`, relay.seatsOf(id)?.join(",") === "0", relay.seatsOf(id)?.join(","));
  }
}

// A drop record must not grow without bound: `close` clears it at once, and once the clock is past the grace
// period — on a tick or on the connection's next event — the record is forgotten and the ID treated as a brand
// new connection, so a client whose socket never closes cannot pin memory for ever.
{
  check("W6 grace default 60000", DROP_GRACE_MS === 60000);
  const relay = makeRelay();
  connect(relay, "g");
  const flood: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    flood.push(...relay.handle({ kind: "join", connectionId: "g", id: "ZZZZZZ", seats: 1 }, 0));
  }
  const drops = dropList(flood);
  check("W6 flood dropped once", drops.length === 1 && drops[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(drops));
  check("W6 drop recorded", relay.isDropped("g"));
  // Within the grace period the connection is ignored as before, and neither an event nor a tick forgets the record.
  check("W6 event inside grace ignored", relay.handle({ kind: "join", connectionId: "g", id: "ZZZZZZ", seats: 1 }, DROP_GRACE_MS - 1).length === 0);
  check("W6 tick inside grace keeps record", relay.tick(DROP_GRACE_MS - 1).length === 0 && relay.isDropped("g"));
  // Past the grace period the record goes, and the ID is a new connection that can do nothing until it connects.
  relay.tick(DROP_GRACE_MS);
  check("W6 tick past grace forgets record", !relay.isDropped("g"));
  const fresh = dropList(relay.handle({ kind: "create", connectionId: "g", seats: 1 }, DROP_GRACE_MS, () => 0.5));
  check("W6 after grace a new connection", fresh.length === 1 && fresh[0].reason === NOT_CONNECTED_DROP_REASON, JSON.stringify(fresh));
  check("W6 the new drop is recorded too", relay.isDropped("g"));

  // A drop followed by `close` clears the record at once, wherever in the grace period the close lands.
  const closer = makeRelay();
  connect(closer, "c");
  dropList(closer.handle({ kind: "message", connectionId: "c", bytes: DEFAULT_RELAY_LIMITS.maxMessageBytes + 1, payload: {} }, 0));
  check("W6 size drop recorded", closer.isDropped("c"));
  check("W6 close clears at once", closer.handle({ kind: "close", connectionId: "c" }, 1).length === 0 && !closer.isDropped("c"));

  // Many refused-origin connections that never close: one tick past the grace period forgets them all.
  const refused = makeRelay(["https://only.example"]);
  const many: string[] = [];
  for (let i = 0; i < 50; i++) {
    const id = `x${i}`;
    many.push(id);
    dropList(refused.handle({ kind: "connect", connectionId: id, origin: "https://evil.example" }, 0));
  }
  check("W6 every refused origin recorded", many.every((id) => refused.isDropped(id)));
  refused.tick(DROP_GRACE_MS - 1);
  check("W6 kept inside the grace period", many.every((id) => refused.isDropped(id)));
  refused.tick(DROP_GRACE_MS);
  check("W6 all forgotten past the grace period", many.every((id) => !refused.isDropped(id)));
}

// The event itself is wire data: `handle` always answers with an array of effects and never throws. An event that
// is not an object, or whose `connectionId` is not a string, has no connection to name and returns no effects; a
// `kind` the relay does not know is dropped with the reason named.
{
  const relay = makeRelay();
  connect(relay, "h");
  const malformed: unknown[] = [null, undefined, "close", 42, ["connect"], { kind: "connect", connectionId: 42 }, {}, { connectionId: null }];
  for (const event of malformed) {
    const label = JSON.stringify(event) ?? String(event);
    let out: RelayEffect[] | undefined;
    let threw = false;
    try {
      out = relay.handle(event as unknown as RelayEvent, 0);
    } catch {
      threw = true;
    }
    check(`W7 ${label} returns no effects and does not throw`, !threw && Array.isArray(out) && out.length === 0, `threw=${threw}`);
    check(`W7 ${label} touches nothing`, relay.hasConnection("h") && !relay.isDropped("h"));
  }
  const bogus = relay.handle({ kind: "bogus", connectionId: "h" } as unknown as RelayEvent, 1);
  check("W7 unknown kind returns an array", Array.isArray(bogus), JSON.stringify(bogus));
  const bogusDrops = dropList(bogus);
  check("W7 unknown kind dropped", bogusDrops.length === 1 && bogusDrops[0].connection === "h" && bogusDrops[0].reason === UNKNOWN_EVENT_DROP_REASON, JSON.stringify(bogusDrops));
  check("W7 unknown kind sends nothing", frames(bogus, "h").length === 0);
  check("W7 ignored after the drop", relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 2).length === 0);
}

// A connectionId longer than the socket layer ever assigns is wire data too: treated as malformed, with no
// connection to name, rather than hashed as a Map key on every attempt.
{
  const relay = makeRelay();
  const giant = "c".repeat(MAX_CONNECTION_ID_LENGTH + 1);
  const out = relay.handle({ kind: "connect", connectionId: giant, origin: ORIGIN }, 0);
  check("W8 oversized connectionId returns no effects", out.length === 0, JSON.stringify(out));
  check("W8 oversized connectionId holds nothing", !relay.hasConnection(giant));
  const atLimit = "c".repeat(MAX_CONNECTION_ID_LENGTH);
  check("W8 connectionId at the limit accepted", relay.handle({ kind: "connect", connectionId: atLimit, origin: ORIGIN }, 0).length === 0);
  check("W8 connectionId at the limit holds a connection", relay.hasConnection(atLimit));
}

// A connection that connects but creates or joins no session has no heartbeat of its own: tick drops it once it
// has sent nothing for the heartbeat period, so a socket that only ever connects cannot hold memory for ever.
{
  const relay = makeRelay();
  connect(relay, "idle");
  check("W9 open just before heartbeat", relay.tick(DEFAULT_RELAY_LIMITS.heartbeatMs - 1).length === 0);
  check("W9 still holds the connection", relay.hasConnection("idle"));
  const dropped = relay.tick(DEFAULT_RELAY_LIMITS.heartbeatMs);
  const idleDrop = dropList(dropped).find((d) => d.connection === "idle");
  check("W9 idle connection dropped", idleDrop !== undefined && idleDrop.reason === CONNECTION_IDLE_DROP_REASON, JSON.stringify(dropList(dropped)));
  check("W9 idle connection forgotten", !relay.hasConnection("idle"));

  // A connection that is in a session is left to the session's own heartbeat, not this one: a quiet joiner must
  // not be dropped just because it sends nothing itself (REQ-RELAY-6: a session lives on its host alone).
  const relay2 = makeRelay();
  connect(relay2, "h");
  connect(relay2, "j");
  const id = createdId(relay2.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  relay2.handle({ kind: "join", connectionId: "j", id, seats: 1 }, 0);
  relay2.handle({ kind: "heartbeat", connectionId: "h" }, DEFAULT_RELAY_LIMITS.heartbeatMs * 4);
  const stillOpen = relay2.tick(DEFAULT_RELAY_LIMITS.heartbeatMs * 4 + DEFAULT_RELAY_LIMITS.heartbeatMs - 1);
  check("W9 quiet joiner in a live session not dropped for being quiet", !dropList(stillOpen).some((d) => d.connection === "j"), JSON.stringify(dropList(stillOpen)));

  // Any later event resets the idle clock, same as the rate window does.
  const relay3 = makeRelay();
  connect(relay3, "active");
  relay3.handle({ kind: "heartbeat", connectionId: "active" }, DEFAULT_RELAY_LIMITS.heartbeatMs - 1);
  check("W9 activity resets the idle clock", relay3.tick(DEFAULT_RELAY_LIMITS.heartbeatMs).length === 0);
}

// Hostile key-like strings behave as ordinary values, whether given as a session id or used as a connectionId:
// every keyed store here is a Map or a Set, but a refactor to a plain object would silently break on these.
{
  for (const hostile of ["__proto__", "constructor", "toString"]) {
    const relay = makeRelay();
    connect(relay, "p");
    const out = relay.handle({ kind: "join", connectionId: "p", id: hostile, seats: 1 }, 1);
    check(`W10 join with id "${hostile}" refused`, refusal(out, "p") === "No such session", JSON.stringify(out));
  }
  for (const hostile of ["__proto__", "constructor", "toString"]) {
    const relay = makeRelay();
    connect(relay, hostile);
    const id = createdId(relay.handle({ kind: "create", connectionId: hostile, seats: 2 }, 0, () => 0.5));
    check(`W10 connectionId "${hostile}" creates a session`, id.length === SESSION_ID_LENGTH, id);
    connect(relay, `${hostile}-j`);
    const joined = relay.handle({ kind: "join", connectionId: `${hostile}-j`, id, seats: 1 }, 1);
    check(`W10 connectionId "${hostile}" told joined`, frames(joined, hostile).some((f) => f.type === "joined"));
    check(`W10 connectionId "${hostile}" closes cleanly`, relay.handle({ kind: "close", connectionId: hostile }, 2).length >= 0);
  }
}

// validateRelayConfig and the RelayCore constructor answer with the named-field error the comment promises, even
// for a config that is not an object, and reject an origin that can never match a real Origin header.
{
  let message = "";
  try {
    validateRelayConfig(null as unknown as RelayConfig);
  } catch (err) {
    message = (err as Error).message;
  }
  check("W11 null config named error", message.startsWith("relay:"), message);
  let ctorMessage = "";
  try {
    new RelayCore(null as unknown as RelayConfig);
  } catch (err) {
    ctorMessage = (err as Error).message;
  }
  check("W11 RelayCore(null) named error", ctorMessage.startsWith("relay:"), ctorMessage);

  let emptyOriginThrew = false;
  try {
    validateRelayConfig({ allowedOrigins: [""] });
  } catch {
    emptyOriginThrew = true;
  }
  check("W11 empty origin rejected", emptyOriginThrew);

  let paddedOriginThrew = false;
  try {
    validateRelayConfig({ allowedOrigins: [" https://x "] });
  } catch {
    paddedOriginThrew = true;
  }
  check("W11 whitespace-padded origin rejected", paddedOriginThrew);
}

// nowMs is the caller's own clock, not wire data: a non-finite one throws loudly rather than silently breaking
// the comparisons that use it (NaN - x >= y is false everywhere).
{
  const relay = makeRelay();
  connect(relay, "h");
  for (const bad of [NaN, Infinity, -Infinity]) {
    let threw = false;
    try {
      relay.handle({ kind: "heartbeat", connectionId: "h" }, bad);
    } catch {
      threw = true;
    }
    check(`W12 handle rejects nowMs ${bad}`, threw);
    let tickThrew = false;
    try {
      relay.tick(bad);
    } catch {
      tickThrew = true;
    }
    check(`W12 tick rejects nowMs ${bad}`, tickThrew);
  }
}

// REQ-RELAY-7: core does no I/O; imports nothing from node/ws/phaser/DOM; no clock/random/DOM globals.
{
  const core = readFileSync(resolve(process.cwd(), "src/relay/core.ts"), "utf8");
  // Both `import ... from "x"` and a bare side-effect `import "x"` (no "from" at all) name a specifier; a dynamic
  // `import(...)` names nothing statically, so it is caught separately as a forbidden token below.
  const fromSpecifiers = [...core.matchAll(/(?:^|\n)\s*(?:import|export)[^;"']*?from\s*["']([^"']+)["']/g)].map((m) => m[1]);
  const bareSpecifiers = [...core.matchAll(/(?:^|\n)\s*import\s*["']([^"']+)["']/g)].map((m) => m[1]);
  const specifiers = [...fromSpecifiers, ...bareSpecifiers];
  const badImports = specifiers.filter((s) => s.startsWith("node:") || s === "ws" || s.startsWith("phaser") || s === "window" || s === "document" || s === "fetch");
  check("R7 no forbidden imports", badImports.length === 0, badImports.join(", "));
  const tokens = ["Date.now", "Math.random", "window.", "document.", "WebSocket", "fetch(", "XMLHttpRequest", "localStorage", "setTimeout(", "setInterval(", "require(", "process.", "import("];
  const used = tokens.filter((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const bare = /^[A-Za-z_$][\w$]*$/.test(token);
    return new RegExp(bare ? `\\b${escaped}\\b` : escaped).test(core);
  });
  check("R7 no clock/random/DOM globals", used.length === 0, used.join(", "));
}

// REQ-RELAY-8: the committed reference equals the generator's output; the INDEX line exists.
{
  const generated = renderRelayDoc();
  check("R8 generating twice identical", generated === renderRelayDoc());
  const onDisk = readFileSync(resolve(process.cwd(), "references/documents/network-messages.md"), "utf8");
  if (onDisk !== generated) {
    const expected = generated.split("\n");
    const actual = onDisk.split("\n");
    const rows = Math.max(expected.length, actual.length);
    let shown = 0;
    for (let i = 0; i < rows && shown < 5; i++) {
      if (expected[i] !== actual[i]) {
        console.log(`FAIL references/documents/network-messages.md line ${i + 1} differs (run npm run relay:doc) -- generated: ${JSON.stringify(expected[i])} file: ${JSON.stringify(actual[i])}`);
        shown++;
      }
    }
    if (shown === 0) console.log(`FAIL references/documents/network-messages.md differs only in length: file ${actual.length} lines, generated ${expected.length}`);
    failures++;
  } else {
    check("R8 committed reference matches tables", true);
  }
  const index = readFileSync(resolve(process.cwd(), "references/documents/INDEX.md"), "utf8");
  check("R8 index lists network messages", index.includes("[Network messages](network-messages.md)"));
}

if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("relay: all checks passed");