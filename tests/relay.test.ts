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
// Prints PASS as well as FAIL, as tests/party.test.ts does: scripts/run-tests.mjs counts the PASS lines, so a
// suite that prints only failures reports no checks at all.
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) {
    failures++;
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
  // A draw that is not a finite number fails its attempt instead of building an ID out of "undefined" characters,
  // which would be accepted as unique: one bad draw is retried, and a source that never recovers still ends in
  // the error frame.
  let draws = 0;
  const flaky = () => {
    draws++;
    return draws === 1 ? NaN : 0.5;
  };
  const r4 = makeRelay();
  connect(r4, "a");
  const idFlaky = createdId(r4.handle({ kind: "create", connectionId: "a", seats: 1 }, 0, flaky));
  check("R1 NaN draw retried", idFlaky === "SSSSSS", idFlaky);
  check("R1 NaN draw creates the session", r4.seatsOf("SSSSSS") !== undefined);
  const r5 = makeRelay();
  connect(r5, "a");
  let nanOut: RelayEffect[] = [];
  let nanThrew = false;
  try {
    nanOut = r5.handle({ kind: "create", connectionId: "a", seats: 1 }, 0, () => NaN);
  } catch {
    nanThrew = true;
  }
  check("R1 NaN source does not throw", !nanThrew);
  check("R1 NaN source answers with error", errorReason(nanOut, "a") === SESSION_UNAVAILABLE_REASON, JSON.stringify(nanOut));
  check("R1 NaN source creates nothing", createdId(nanOut) === "" && nanOut.every((e) => e.kind === "send"), JSON.stringify(nanOut));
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

// REQ-SNAP-4: a host message to "all" goes once to each joiner connection, and to no one else.
{
  const relay = makeRelay();
  for (const id of ["h", "a", "b", "h2", "k"]) connect(relay, id);
  const rnd = alphabetRandom();
  const idA = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  relay.handle({ kind: "join", connectionId: "a", id: idA, seats: 2 }, 1);
  relay.handle({ kind: "join", connectionId: "b", id: idA, seats: 1 }, 2);
  const idB = createdId(relay.handle({ kind: "create", connectionId: "h2", seats: 1 }, 3, rnd));
  relay.handle({ kind: "join", connectionId: "k", id: idB, seats: 1 }, 4);
  const all = relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: { n: 7 }, seat: "all" }, 5);
  const toA = frames(all, "a").flatMap((f) => (f.type === "forward" ? [f] : []));
  const toB = frames(all, "b").flatMap((f) => (f.type === "forward" ? [f] : []));
  check("S4 a broadcast reaches a joiner with two seats once, not once per seat", toA.length === 1 && toA[0].fromSeat === null && toA[0].toSeat === null && JSON.stringify(toA[0].payload) === '{"n":7}');
  check("S4 a broadcast reaches the other joiner once", toB.length === 1);
  check("S4 a broadcast reaches neither the host nor another session", frames(all, "h").length === 0 && frames(all, "h2").length === 0 && frames(all, "k").length === 0);
  const joinerAll = relay.handle({ kind: "message", connectionId: "a", bytes: 10, payload: { n: 8 }, seat: "all" }, 6);
  check("S4 a joiner's \"all\" goes only to the host, tagged with its first seat", frames(joinerAll, "h").length === 1 && frames(joinerAll, "b").length === 0 && frames(joinerAll, "a").length === 0 && frames(joinerAll, "k").length === 0 && frames(joinerAll, "h").some((f) => f.type === "forward" && f.fromSeat === 1));
  check("S4 any other seat value is still an error to the host", ["ALL", "All", "all ", 0, "1", null, [1], { all: true }].every((seat, i) => errorReason(relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: seat as never }, 7 + i), "h") === "No such seat" || seat === 0));
  const lone = makeRelay();
  connect(lone, "h");
  const idL = createdId(lone.handle({ kind: "create", connectionId: "h", seats: 2 }, 0, alphabetRandom()));
  check("S4 with no joiners a broadcast goes nowhere and is not an error", lone.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: "all" }, 1).length === 0 && idL.length > 0);
  check("S4 a broadcast over the size limit is dropped, not forwarded", frames(relay.handle({ kind: "message", connectionId: "h", bytes: 5000, payload: {}, seat: "all" }, 30), "a").every((f) => f.type !== "forward"));
  const flood = makeRelay();
  connect(flood, "h");
  connect(flood, "a");
  const idF = createdId(flood.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, alphabetRandom()));
  flood.handle({ kind: "join", connectionId: "a", id: idF, seats: 1 }, 1);
  let reached = 0;
  for (let i = 0; i < 70; i++) {
    reached += frames(flood.handle({ kind: "message", connectionId: "h", bytes: 10, payload: { i }, seat: "all" }, 40 + i), "a").filter((f) => f.type === "forward").length;
  }
  check("S4 a broadcast counts in the host's rate like any message", reached < 70 && reached > 0, `${reached} reached`);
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

  // The window is fixed, not sliding: it starts with the connection's first event and holds [start, start + window),
  // so a burst that straddles an edge passes up to twice the limit inside a short real stretch. That is the cost of
  // a fixed window and the reference says so; the test pins it, so a switch to a sliding window is a change of
  // behaviour rather than a silent one.
  const straddle = makeRelay();
  connect(straddle, "h");
  connect(straddle, "s");
  const ids = createdId(straddle.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  straddle.handle({ kind: "join", connectionId: "s", id: ids, seats: 1 }, 0);
  // The window opened at 0 holds the connect and the join plus 58 more, all inside [0, 1000).
  let beforeDrops = 0;
  let delivered = 0;
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages - 2; i++) {
    const out = straddle.handle({ kind: "message", connectionId: "s", bytes: 1, payload: i }, 999);
    beforeDrops += dropList(out).length;
    delivered += frames(out, "h").length;
  }
  // At exactly the edge a new window opens, and the same allowance again: 60 more at t=1000, one ms after the last.
  let afterDrops = 0;
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages; i++) {
    const out = straddle.handle({ kind: "message", connectionId: "s", bytes: 1, payload: i }, 1000);
    afterDrops += dropList(out).length;
    delivered += frames(out, "h").length;
  }
  check("R5 burst straddling the edge is not dropped", beforeDrops === 0 && afterDrops === 0, `before=${beforeDrops} after=${afterDrops}`);
  const limit = DEFAULT_RELAY_LIMITS.rateMaxMessages;
  check(
    "R5 a burst across the edge passes twice the limit",
    delivered === 2 * limit - 2 && delivered > limit,
    `delivered=${delivered} limit=${limit}`,
  );
  // The next event past the allowance is dropped, with the fixed window named in the reason.
  const past = dropList(straddle.handle({ kind: "message", connectionId: "s", bytes: 1, payload: 99 }, 1000));
  check(
    "R5 past the second window the rate drop names the fixed window",
    past.length === 1 && past[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS) && past[0].reason.includes("fixed window"),
    JSON.stringify(past),
  );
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
  // Both beat: the host's keeps the session open, the joiner's keeps its own seat — a joiner that goes silent is
  // dropped while the host stays alive (W9).
  beating.handle({ kind: "heartbeat", connectionId: "h" }, 14000);
  beating.handle({ kind: "heartbeat", connectionId: "j1" }, 14000);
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
// A joiner in a live session is held to the same clock: one that goes silent — a half-open socket — is dropped,
// its seats freed and the host told as for any other leave, so it cannot hold a seat while the host stays alive.
{
  const relay = makeRelay();
  connect(relay, "idle");
  check("W9 open just before heartbeat", relay.tick(DEFAULT_RELAY_LIMITS.heartbeatMs - 1).length === 0);
  check("W9 still holds the connection", relay.hasConnection("idle"));
  const dropped = relay.tick(DEFAULT_RELAY_LIMITS.heartbeatMs);
  const idleDrop = dropList(dropped).find((d) => d.connection === "idle");
  check("W9 idle connection dropped", idleDrop !== undefined && idleDrop.reason === CONNECTION_IDLE_DROP_REASON, JSON.stringify(dropList(dropped)));
  check("W9 idle connection forgotten", !relay.hasConnection("idle"));

  const relay2 = makeRelay();
  connect(relay2, "h");
  connect(relay2, "j");
  const id = createdId(relay2.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  relay2.handle({ kind: "join", connectionId: "j", id, seats: 1 }, 0);
  // The host keeps beating, so the session is alive; the joiner sends nothing at all.
  relay2.handle({ kind: "heartbeat", connectionId: "h" }, DEFAULT_RELAY_LIMITS.heartbeatMs * 4);
  const joinerDropped = relay2.tick(DEFAULT_RELAY_LIMITS.heartbeatMs * 4 + DEFAULT_RELAY_LIMITS.heartbeatMs - 1);
  const silentDrop = dropList(joinerDropped).find((d) => d.connection === "j");
  check("W9 silent joiner dropped", silentDrop !== undefined && silentDrop.reason === CONNECTION_IDLE_DROP_REASON, JSON.stringify(dropList(joinerDropped)));
  check("W9 silent joiner's seat freed", relay2.seatsOf(id)?.join(",") === "0", relay2.seatsOf(id)?.join(","));
  check("W9 host told the seat freed", frames(joinerDropped, "h").some((f) => f.type === "seatFreed" && f.seats.join(",") === "1"), JSON.stringify(frames(joinerDropped, "h")));
  check("W9 session still open for the host", relay2.seatsOf(id) !== undefined);
  // The freed seat is usable again.
  connect(relay2, "j2");
  relay2.handle({ kind: "join", connectionId: "j2", id, seats: 1 }, DEFAULT_RELAY_LIMITS.heartbeatMs * 5);
  check("W9 freed seat reopens", relay2.seatsOf(id)?.join(",") === "0,1", relay2.seatsOf(id)?.join(","));

  // A joiner that keeps beating, past the point a silent one would have been dropped, is kept with its seat:
  // every event counts as activity, the joiner's heartbeat included.
  const relay4 = makeRelay();
  connect(relay4, "h");
  connect(relay4, "j");
  const id4 = createdId(relay4.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  relay4.handle({ kind: "join", connectionId: "j", id: id4, seats: 1 }, 0);
  for (let period = 1; period <= 4; period++) {
    const beatMs = period * (DEFAULT_RELAY_LIMITS.heartbeatMs - 1);
    relay4.handle({ kind: "heartbeat", connectionId: "h" }, beatMs);
    relay4.handle({ kind: "heartbeat", connectionId: "j" }, beatMs);
    check(`W9 beating joiner kept for ${period} period(s)`, relay4.tick(beatMs + DEFAULT_RELAY_LIMITS.heartbeatMs - 1).length === 0);
  }
  check("W9 beating joiner keeps its seat", relay4.seatsOf(id4)?.join(",") === "0,1");

  // Only what a client *sends* counts as activity: a joiner that only ever receives forwarded frames from the host
  // is still silent as far as the clock is concerned, and is dropped at the heartbeat period like one that sends
  // nothing at all. Its seat is freed and the host told.
  const relay5 = makeRelay();
  connect(relay5, "h");
  connect(relay5, "j");
  const id5 = createdId(relay5.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  relay5.handle({ kind: "join", connectionId: "j", id: id5, seats: 1 }, 0);
  // The host beats and forwards, so the session lives and the joiner is kept receiving right up to the deadline.
  let received = 0;
  for (let t = 1; t <= DEFAULT_RELAY_LIMITS.heartbeatMs - 1; t += Math.floor(DEFAULT_RELAY_LIMITS.heartbeatMs / 3)) {
    relay5.handle({ kind: "heartbeat", connectionId: "h" }, t);
    received += frames(relay5.handle({ kind: "message", connectionId: "h", bytes: 1, payload: t, seat: 1 }, t), "j").length;
  }
  check("W9 receiving joiner is kept while the host beats", relay5.seatsOf(id5)?.join(",") === "0,1", relay5.seatsOf(id5)?.join(","));
  check("W9 the joiner really did receive frames", received > 0, String(received));
  const receiveOut = relay5.tick(DEFAULT_RELAY_LIMITS.heartbeatMs);
  const receiveDrops = dropList(receiveOut);
  const receiveDrop = receiveDrops.find((d) => d.connection === "j");
  check(
    "W9 a joiner that only receives is dropped at the heartbeat period",
    receiveDrop !== undefined && receiveDrop.reason === CONNECTION_IDLE_DROP_REASON,
    JSON.stringify(receiveDrops),
  );
  check("W9 receiving joiner's seat freed", relay5.seatsOf(id5)?.join(",") === "0", relay5.seatsOf(id5)?.join(","));
  check(
    "W9 host told the receiving joiner left",
    receiveDrops.length > 0 && frames(receiveOut, "h").some((f) => f.type === "seatFreed" && f.seats.join(",") === "1"),
    JSON.stringify(frames(receiveOut, "h")),
  );

  // A joiner that sends its own heartbeat every period is kept past that point, however much it receives.
  const relay6 = makeRelay();
  connect(relay6, "h");
  connect(relay6, "j");
  const id6 = createdId(relay6.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  relay6.handle({ kind: "join", connectionId: "j", id: id6, seats: 1 }, 0);
  for (let period = 1; period <= 3; period++) {
    relay6.handle({ kind: "heartbeat", connectionId: "h" }, period * DEFAULT_RELAY_LIMITS.heartbeatMs);
    relay6.handle({ kind: "heartbeat", connectionId: "j" }, period * DEFAULT_RELAY_LIMITS.heartbeatMs);
  }
  check(
    "W9 a joiner beating every period is kept",
    relay6.tick(3 * DEFAULT_RELAY_LIMITS.heartbeatMs + DEFAULT_RELAY_LIMITS.heartbeatMs - 1).length === 0 &&
      relay6.seatsOf(id6)?.join(",") === "0,1",
    relay6.seatsOf(id6)?.join(","),
  );
  // Then the joiner stops while the host carries on beating: one period of silence and the joiner goes, the session
  // and the host's own seat stay.
  relay6.handle({ kind: "heartbeat", connectionId: "h" }, 4 * DEFAULT_RELAY_LIMITS.heartbeatMs);
  const stopBeating = dropList(relay6.tick(4 * DEFAULT_RELAY_LIMITS.heartbeatMs + DEFAULT_RELAY_LIMITS.heartbeatMs - 1));
  check(
    "W9 the beating joiner is dropped once it stops",
    stopBeating.some((d) => d.connection === "j" && d.reason === CONNECTION_IDLE_DROP_REASON),
    JSON.stringify(stopBeating),
  );
  check("W9 the host outlives its silent joiner", relay6.seatsOf(id6)?.join(",") === "0", relay6.seatsOf(id6)?.join(","));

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
    // The host's close must actually close: the joiner is told the session is closed, and the session is gone.
    const closed = relay.handle({ kind: "close", connectionId: hostile }, 2);
    check(
      `W10 connectionId "${hostile}" close tells the joiner`,
      frames(closed, `${hostile}-j`).some((f) => f.type === "sessionClosed" && f.reason === "The host left the session"),
      JSON.stringify(frames(closed, `${hostile}-j`)),
    );
    check(`W10 connectionId "${hostile}" session gone after close`, relay.seatsOf(id) === undefined, String(relay.seatsOf(id)));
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

// nowMs is the caller's own clock, not wire data, but a non-finite one would silently break every comparison
// against it (NaN - x >= y is false everywhere): `handle` and `tick` never throw, so everything but `close`
// answers with no effects instead. `close` still runs on a non-finite clock: the connection is gone, and its
// seats, session and records must go whatever the clock is — only the drop record that needs a time is skipped.
{
  const relay = makeRelay();
  connect(relay, "h");
  for (const bad of [NaN, Infinity, -Infinity]) {
    check(`W12 handle gives no effects for nowMs ${bad}`, relay.handle({ kind: "heartbeat", connectionId: "h" }, bad).length === 0);
    check(`W12 tick gives no effects for nowMs ${bad}`, relay.tick(bad).length === 0);
  }

  // A joiner's close on a non-finite clock still frees its seats and tells the host.
  const joiner = makeRelay();
  connect(joiner, "h");
  connect(joiner, "j");
  const idJ = createdId(joiner.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  joiner.handle({ kind: "join", connectionId: "j", id: idJ, seats: 1 }, 1);
  let joinerClosed: RelayEffect[] = [];
  let joinerThrew = false;
  try {
    joinerClosed = joiner.handle({ kind: "close", connectionId: "j" }, NaN);
  } catch {
    joinerThrew = true;
  }
  check("W12 NaN joiner close does not throw", !joinerThrew);
  check("W12 NaN joiner close frees the seat", joiner.seatsOf(idJ)?.join(",") === "0", joiner.seatsOf(idJ)?.join(","));
  check("W12 NaN joiner close tells the host", frames(joinerClosed, "h").some((f) => f.type === "seatFreed" && f.seats.join(",") === "1"), JSON.stringify(joinerClosed));
  check("W12 NaN joiner close leaves nothing behind", !joiner.hasConnection("j") && !joiner.isDropped("j"));

  // A host's close on a non-finite clock still closes the session, tells every joiner once and drops them.
  const host = makeRelay();
  connect(host, "h");
  connect(host, "j");
  const idH = createdId(host.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  host.handle({ kind: "join", connectionId: "j", id: idH, seats: 1 }, 1);
  let hostClosed: RelayEffect[] = [];
  let hostThrew = false;
  try {
    hostClosed = host.handle({ kind: "close", connectionId: "h" }, NaN);
  } catch {
    hostThrew = true;
  }
  check("W12 NaN host close does not throw", !hostThrew);
  check("W12 NaN host close closes the session", host.seatsOf(idH) === undefined);
  check("W12 NaN host close tells the joiner", frames(hostClosed, "j").some((f) => f.type === "sessionClosed" && f.reason === "The host left the session"), JSON.stringify(hostClosed));
  check("W12 NaN host close drops the joiner", dropList(hostClosed).some((d) => d.connection === "j" && d.reason === "session closed"));
  check("W12 NaN host close closes once", host.handle({ kind: "close", connectionId: "h" }, NaN).length === 0);
  connect(host, "z");
  check("W12 the closed ID is refused after", refusal(host.handle({ kind: "join", connectionId: "z", id: idH, seats: 1 }, 2), "z") === "No such session");
}

// The REQ-RELAY-7 scans, as functions of a source string so the scans themselves are tested: comments and string
// literals are stripped first, so prose that ends a sentence with a forbidden token — "the window." — is not a
// use of it, while real code still is. A simple scanner: line and block comments go, and with `keepStrings` off
// every string literal is replaced by one space (an escape inside a string is skipped). Template literals are
// stripped whole; none of the core's interpolate a forbidden token, and a whole-literal strip is the safe
// direction for a scan like this. The import scan keeps its strings — the specifier is the string.
function stripSource(source: string, keepStrings: boolean): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") i++;
    } else if (c === "/" && next === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) i++;
      i += 2;
    } else if (!keepStrings && (c === "\"" || c === "'" || c === "`")) {
      const quote = c;
      i++;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\") i++;
        i++;
      }
      i++;
      out += " ";
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

// The tokens whose presence in code means the core reaches for a clock, a random source or the DOM.
const FORBIDDEN_TOKENS = ["Date.now", "Math.random", "window.", "document.", "WebSocket", "fetch(", "XMLHttpRequest", "localStorage", "setTimeout(", "setInterval(", "require(", "process.", "import("];

function forbiddenTokenHits(source: string): string[] {
  const code = stripSource(source, false);
  return FORBIDDEN_TOKENS.filter((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const bare = /^[A-Za-z_$][\w$]*$/.test(token);
    return new RegExp(bare ? `\\b${escaped}\\b` : escaped).test(code);
  });
}

function forbiddenImportHits(source: string): string[] {
  const code = stripSource(source, true);
  // Both `import ... from "x"` and a bare side-effect `import "x"` (no "from" at all) name a specifier; a dynamic
  // `import(...)` names nothing statically, so it is caught as a forbidden token instead.
  const fromSpecifiers = [...code.matchAll(/(?:^|\n)\s*(?:import|export)[^;"']*?from\s*["']([^"']+)["']/g)].map((m) => m[1]);
  const bareSpecifiers = [...code.matchAll(/(?:^|\n)\s*import\s*["']([^"']+)["']/g)].map((m) => m[1]);
  return [...fromSpecifiers, ...bareSpecifiers].filter((s) => s.startsWith("node:") || s === "ws" || s.startsWith("phaser") || s === "window" || s === "document" || s === "fetch");
}

// REQ-RELAY-7: core does no I/O; imports nothing from node/ws/phaser/DOM; no clock/random/DOM globals.
{
  const core = readFileSync(resolve(process.cwd(), "src/relay/core.ts"), "utf8");
  const badImports = forbiddenImportHits(core);
  check("R7 no forbidden imports", badImports.length === 0, badImports.join(", "));
  const used = forbiddenTokenHits(core);
  check("R7 no clock/random/DOM globals", used.length === 0, used.join(", "));

  // The scan sees code, not prose or data: a comment that ends a sentence with a forbidden token passes, and real
  // use of it still fails.
  const prose = "// The relay never touches the window. or the document.\n/* nor process. */\nexport const SAFE = 1;\n";
  check("R7 comment with a forbidden word passes", forbiddenTokenHits(prose).length === 0, forbiddenTokenHits(prose).join(", "));
  check("R7 commented-out import passes", forbiddenImportHits("// import * as fs from \"node:fs\"\n/*\nimport * as path from \"node:path\"\n*/\nexport const SAFE = 1;\n").length === 0);
  const inString = "export const SAFE = \"the window.\";\n";
  check("R7 string with a forbidden word passes", forbiddenTokenHits(inString).length === 0, forbiddenTokenHits(inString).join(", "));
  const realUse = "export const BAD = window.innerWidth;\n";
  check("R7 real window. use fails", forbiddenTokenHits(realUse).join(",") === "window.", forbiddenTokenHits(realUse).join(", "));
  const realImport = "import * as fs from \"node:fs\";\n";
  check("R7 real forbidden import fails", forbiddenImportHits(realImport).join(",") === "node:fs", forbiddenImportHits(realImport).join(", "));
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