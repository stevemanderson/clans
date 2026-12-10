// Checks for the relay core (Network play 01, rules-only slice, REQ-RELAY-1..8). Run with `npm test`.
// The core is pure data in / data out, so this suite drives it with a fake clock (the nowMs argument) and a
// fake random source, never waiting on real time.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_RELAY_LIMITS,
  RelayCore,
  type RelayEffect,
  type RelayFrame,
  type RelayLimits,
  SESSION_ID_ALPHABET,
  SESSION_ID_LENGTH,
  rateDropReason,
  sizeDropReason,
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
  const a = createdId(r2.handle({ kind: "create", connectionId: "a", seats: 1 }, 0, repeat));
  const b = createdId(r2.handle({ kind: "create", connectionId: "b", seats: 1 }, 0, repeat));
  check("R1 collision retried", a === "AAAAAA" && b === "SSSSSS" && a !== b, `${a}/${b}`);
  check("R1 both live", r2.seatsOf(a) !== undefined && r2.seatsOf(b) !== undefined);
  // A source that never changes would loop forever; the retry is bounded and fails loudly.
  const r3 = makeRelay();
  r3.handle({ kind: "create", connectionId: "a", seats: 1 }, 0, () => 0.5);
  let threw = false;
  try {
    r3.handle({ kind: "create", connectionId: "b", seats: 1 }, 0, () => 0.5);
  } catch {
    threw = true;
  }
  check("R1 constant source throws", threw);
}

// REQ-RELAY-2: joiner added, host told seats; unknown, closed and near-miss IDs all give exactly "No such session".
{
  const relay = makeRelay();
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
  const idL = createdId(leak.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  const nearL = idL.slice(0, 5) + (idL[5] === "A" ? "B" : "A");
  const liveAnswer = refusal(leak.handle({ kind: "join", connectionId: "x", id: idL, seats: 0 }, 1), "x");
  const unknownAnswer = refusal(leak.handle({ kind: "join", connectionId: "y", id: "ZZZZZZ", seats: 0 }, 2), "y");
  const nearAnswer = refusal(leak.handle({ kind: "join", connectionId: "z", id: nearL, seats: 0 }, 3), "z");
  check("R2 bad seat count same answer everywhere", liveAnswer === unknownAnswer && unknownAnswer === nearAnswer && liveAnswer === "Seats must be 1 to 4", `${liveAnswer}/${unknownAnswer}/${nearAnswer}`);
  check("R2 five seats same answer everywhere", refusal(leak.handle({ kind: "join", connectionId: "x2", id: idL, seats: 5 }, 4), "x2") === refusal(leak.handle({ kind: "join", connectionId: "y2", id: "ZZZZZZ", seats: 5 }, 5), "y2"));
  check("R2 refused joins change nothing", leak.seatsOf(idL)?.join(",") === "0", leak.seatsOf(idL)?.join(","));
}

// REQ-RELAY-3: at most 4 seats; host claims local seats at create; join passing four refused and changes nothing; race gives last seat to first caller.
{
  const relay = makeRelay();
  const rnd = alphabetRandom();
  const id = createdId(relay.handle({ kind: "create", connectionId: "h", seats: 2 }, 0, rnd));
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
  const sneak = relay.handle({ kind: "message", connectionId: "j1", bytes: 10, payload: { sessionId: idB, seat: 1 }, seat: 1 }, 6);
  check("R4 joiner never reaches other session", frames(sneak, "h2").length === 0 && frames(sneak, "k1").length === 0);
  check("R4 joiner never reaches other joiner", frames(sneak, "j1").length === 0);
  check("R4 sneak still reaches own host", frames(sneak, "h").length === 1);
  const freeSeat = relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: 2 }, 7);
  check("R4 free seat error to host only", errorReason(freeSeat, "h") === "No such seat" && frames(freeSeat, "j1").length === 0 && frames(freeSeat, "h2").length === 0 && frames(freeSeat, "k1").length === 0);
  check("R4 out-of-range seat error", errorReason(relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {}, seat: 9 }, 8), "h") === "No such seat");
  check("R4 no seat error", errorReason(relay.handle({ kind: "message", connectionId: "h", bytes: 10, payload: {} }, 9), "h") === "No such seat");
  // A seat the host holds itself is not a destination: the payload would only come back to its sender.
  const own = makeRelay();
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
  const id = createdId(sized.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  sized.handle({ kind: "join", connectionId: "j", id, seats: 1 }, 1);
  const big = dropList(sized.handle({ kind: "message", connectionId: "j", bytes: 4097, payload: {} }, 2));
  check("R5 oversized drop names size limit", big.length === 1 && big[0].reason === sizeDropReason(DEFAULT_RELAY_LIMITS), big.map((d) => d.reason).join(";"));
  const sized2 = makeRelay();
  const id2 = createdId(sized2.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  sized2.handle({ kind: "join", connectionId: "j", id: id2, seats: 1 }, 1);
  check("R5 exactly-limit allowed", dropList(sized2.handle({ kind: "message", connectionId: "j", bytes: 4096, payload: {} }, 2)).length === 0);

  const flood = makeRelay();
  const idf = createdId(flood.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  // Every event counts, the join included, so 59 messages fill a window of 60 (REQ-RELAY-5).
  flood.handle({ kind: "join", connectionId: "j", id: idf, seats: 1 }, 0);
  let flooded = 0;
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages - 1; i++) flooded += dropList(flood.handle({ kind: "message", connectionId: "j", bytes: 1, payload: i }, 0)).length;
  check("R5 60 events in window pass", flooded === 0);
  const over = dropList(flood.handle({ kind: "message", connectionId: "j", bytes: 1, payload: 60 }, 999));
  check("R5 61st event drop names rate limit", over.length === 1 && over[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS));

  const edge = makeRelay();
  const ide = createdId(edge.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, () => 0.5));
  edge.handle({ kind: "join", connectionId: "j", id: ide, seats: 1 }, 0);
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages - 1; i++) edge.handle({ kind: "message", connectionId: "j", bytes: 1, payload: i }, 0);
  const atEdge = edge.handle({ kind: "message", connectionId: "j", bytes: 1, payload: 60 }, 1000);
  check("R5 window edge starts new window", dropList(atEdge).length === 0 && frames(atEdge, "h").length === 1);
}

// REQ-RELAY-5 again: the limits reach every connection, not only the ones that have joined a session.
{
  // A client guessing IDs: join is refused every time and still counts, so a flood of them is dropped.
  const guesser = makeRelay();
  let guessed: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    guessed = guesser.handle({ kind: "join", connectionId: "g", id: "AAAAAA", seats: 1 }, 0);
  }
  const gDrops = dropList(guessed);
  check("R5 join flood dropped with rate reason", gDrops.length === 1 && gDrops[0].connection === "g" && gDrops[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(gDrops));

  // A connection in no session at all: its messages are still limited, and dropped for the rate.
  const silent = makeRelay();
  let loose: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    loose = silent.handle({ kind: "message", connectionId: "n", bytes: 1, payload: i }, 0);
  }
  const nDrops = dropList(loose);
  check("R5 sessionless message flood dropped", nDrops.length === 1 && nDrops[0].connection === "n" && nDrops[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(nDrops));

  // create and heartbeat are limited too.
  const maker = makeRelay();
  let made: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    made = maker.handle({ kind: "create", connectionId: "c", seats: 1 }, 0, () => 0.5);
  }
  check("R5 create flood dropped", dropList(made).length === 1 && dropList(made)[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS));
  const beater = makeRelay();
  let beaten: RelayEffect[] = [];
  for (let i = 0; i < DEFAULT_RELAY_LIMITS.rateMaxMessages + 1; i++) {
    beaten = beater.handle({ kind: "heartbeat", connectionId: "b" }, 0);
  }
  check("R5 sessionless heartbeat flood dropped", dropList(beaten).length === 1 && dropList(beaten)[0].reason === rateDropReason(DEFAULT_RELAY_LIMITS));

  // The size limit reaches a message from a connection in no session.
  const big = dropList(makeRelay().handle({ kind: "message", connectionId: "n", bytes: 4097, payload: {} }, 0));
  check("R5 oversized sessionless message dropped", big.length === 1 && big[0].reason === sizeDropReason(DEFAULT_RELAY_LIMITS), JSON.stringify(big));

  // A limit given as undefined keeps its default rather than switching itself off.
  const undef = new RelayCore({ allowedOrigins: [ORIGIN], limits: { maxMessageBytes: undefined, heartbeatMs: undefined } });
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
  const idl = createdId(leaver.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  leaver.handle({ kind: "join", connectionId: "j1", id: idl, seats: 1 }, 1);
  leaver.handle({ kind: "join", connectionId: "j2", id: idl, seats: 1 }, 2);
  const left = leaver.handle({ kind: "close", connectionId: "j1" }, 3);
  check("R6 joiner leaves frees seats", leaver.seatsOf(idl)?.join(",") === "0,2", leaver.seatsOf(idl)?.join(","));
  check("R6 host told seats freed", frames(left, "h").some((f) => f.type === "seatFreed" && f.seats.join(",") === "1"));
  leaver.handle({ kind: "join", connectionId: "j3", id: idl, seats: 1 }, 4);
  check("R6 freed seat retakeable", leaver.seatsOf(idl)?.join(",") === "0,1,2", leaver.seatsOf(idl)?.join(","));

  const silent = makeRelay();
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
  const idb = createdId(beating.handle({ kind: "create", connectionId: "h", seats: 1 }, 0, rnd));
  beating.handle({ kind: "join", connectionId: "j1", id: idb, seats: 1 }, 1);
  beating.handle({ kind: "heartbeat", connectionId: "h" }, 14000);
  check("R6 heartbeat keeps open", beating.tick(14000 + 14999).length === 0);
  check("R6 still closes after last beat", beating.tick(14000 + 15000).length > 0);
}

// REQ-RELAY-7: core does no I/O; imports nothing from node/ws/phaser/DOM; no clock/random/DOM globals.
{
  const core = readFileSync(resolve(process.cwd(), "src/relay/core.ts"), "utf8");
  const specifiers = [...core.matchAll(/(?:^|\n)\s*(?:import|export)[^;"']*?from\s*["']([^"']+)["']/g)].map((m) => m[1]);
  const badImports = specifiers.filter((s) => s.startsWith("node:") || s === "ws" || s.startsWith("phaser") || s === "window" || s === "document" || s === "fetch");
  check("R7 no forbidden imports", badImports.length === 0, badImports.join(", "));
  const tokens = ["Date.now", "Math.random", "window.", "document.", "WebSocket", "fetch(", "XMLHttpRequest", "localStorage", "setTimeout(", "setInterval(", "require(", "process."];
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