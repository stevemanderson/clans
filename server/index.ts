// The relay as a WebSocket service (Network play 01b, REQ-SOCK-1..8): sockets in front of RelayCore. This file does
// the I/O the core refuses to: it turns frames into core events, runs the effects the core returns and ticks its
// clock. It knows no game rules and keeps no session state of its own.
import { createServer, type IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import {
  BAD_FRAME_REASON,
  MAX_BUFFERED_BYTES,
  SEND_BACKLOG_REASON,
  DEFAULT_MAX_CONNECTIONS,
  DEFAULT_PORT,
  DEFAULT_TICK_MS,
  DROP_CLOSE_CODE,
  MAX_CLOSE_REASON_BYTES,
  MAX_PAYLOAD_BYTES,
  TERMINATE_AFTER_MS,
} from "./wire";
import { DEFAULT_RELAY_LIMITS, RelayCore, type RelayConfig, type RelayEffect, type RelayEvent, type RelayLimits, sizeDropReason } from "../src/relay/core";

export { BAD_FRAME_REASON, MAX_PAYLOAD_BYTES };

export interface StartOptions {
  port: number;
  allowedOrigins: readonly string[];
  limits?: Partial<RelayLimits>;
  tickMs?: number;
  maxConnections?: number;
  log?: (line: string) => void;
}

export interface RunningRelay {
  port: number;
  close(): Promise<void>;
}

// REQ-SOCK-5: IDs must not be guessable from earlier ones, so the source is the platform's CSPRNG.
export function cryptoRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

function cutReason(reason: string): string {
  const points = [...reason];
  while (points.length > 0 && Buffer.byteLength(points.join("")) > MAX_CLOSE_REASON_BYTES) {
    points.pop();
  }
  return points.join("");
}

// REQ-SOCK-2: one text frame to a core event, or undefined when the frame is bad. `connectionId` is the server's,
// never anything in the frame.
function toEvent(connectionId: string, bytes: number, text: string): RelayEvent | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const frame = value as Record<string, unknown>;
  switch (frame.type) {
    case "create":
      return { kind: "create", connectionId, seats: frame.seats as number };
    case "join":
      return { kind: "join", connectionId, id: frame.id as string, seats: frame.seats as number };
    case "message":
      return { kind: "message", connectionId, bytes, payload: frame.payload, seat: frame.seat as number | undefined };
    case "heartbeat":
      return { kind: "heartbeat", connectionId };
    default:
      return undefined;
  }
}

export function startRelay(options: StartOptions): Promise<RunningRelay> {
  const log = options.log ?? ((line: string) => console.log(line));
  const config: RelayConfig = { allowedOrigins: options.allowedOrigins, limits: options.limits };
  const core = new RelayCore(config);
  const limits: RelayLimits = { ...DEFAULT_RELAY_LIMITS, ...options.limits };
  const maxConnections = options.maxConnections ?? DEFAULT_MAX_CONNECTIONS;
  const sockets = new Map<string, WebSocket>();
  // Connections the relay has dropped: whatever they send before their socket closes is ignored unparsed.
  const dropped = new Set<string>();
  let nextConnection = 1;

  function run(effects: RelayEffect[]): void {
    for (const effect of effects) {
      if (effect.kind === "send") {
        const socket = sockets.get(effect.to);
        if (socket !== undefined && socket.readyState === socket.OPEN) {
          // A peer that stops reading would let `ws` buffer for ever: past the backlog limit it is dropped instead.
          if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
            drop(effect.to, SEND_BACKLOG_REASON);
            continue;
          }
          socket.send(JSON.stringify(effect.frame));
        }
      } else {
        drop(effect.connection, effect.reason);
      }
    }
  }

  // REQ-SOCK-3: close with 1008 and the reason, then terminate if the peer has not closed within a second.
  function drop(connectionId: string, reason: string): void {
    const socket = sockets.get(connectionId);
    // Only a connection with a live socket is remembered as dropped: `closeOnce` is what forgets it, and a socket that
    // is already gone will never run it again.
    if (socket === undefined) {
      return;
    }
    dropped.add(connectionId);
    log(`drop ${connectionId}: ${reason}`);
    try {
      socket.close(DROP_CLOSE_CODE, cutReason(reason));
    } catch {
      socket.terminate();
    }
    setTimeout(() => {
      try {
        socket.terminate();
      } catch {
        // Already gone.
      }
    }, TERMINATE_AFTER_MS).unref();
  }

  function handle(event: RelayEvent): void {
    run(core.handle(event, Date.now(), cryptoRandom));
  }

  const http = createServer((request, response) => {
    if (request.method === "GET" && request.url === "/healthz") {
      response.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
      return;
    }
    response.writeHead(404, { "Content-Type": "text/plain" }).end("not found");
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });

  // REQ-SOCK-7: over the cap, the upgrade is refused with 503 and never becomes a socket.
  http.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    // After `upgrade` the socket is ours: Node has removed its own error handler, so a reset on a branch that never
    // reaches `handleUpgrade` would be an uncaught exception that ends the process. Handle it before anything else.
    socket.on("error", () => socket.destroy());
    // The path is compared as text, not parsed: a malformed request target must never be able to throw here.
    const path = (request.url ?? "").split("?")[0];
    if (path !== "/") {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n", () => socket.destroy());
      return;
    }
    if (sockets.size >= maxConnections) {
      socket.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n", () => socket.destroy());
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      const connectionId = `c${nextConnection++}`;
      sockets.set(connectionId, ws);
      log(`connect ${connectionId}`);
      let closed = false;
      const closeOnce = () => {
        if (closed) {
          return;
        }
        closed = true;
        sockets.delete(connectionId);
        log(`close ${connectionId}`);
        handle({ kind: "close", connectionId });
        dropped.delete(connectionId);
      };
      ws.on("message", (data: RawData, isBinary: boolean) => {
        if (dropped.has(connectionId)) {
          return;
        }
        const buffer = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as ArrayBuffer);
        // The core checks size on `message` only (the one event that carries `bytes`), but create, join and heartbeat
        // frames carry client-controlled fields too, so the size limit is applied here to every frame.
        if (buffer.length > limits.maxMessageBytes) {
          drop(connectionId, sizeDropReason(limits));
          return;
        }
        const event = isBinary ? undefined : toEvent(connectionId, buffer.length, buffer.toString("utf8"));
        if (event === undefined) {
          drop(connectionId, BAD_FRAME_REASON);
          return;
        }
        handle(event);
      });
      ws.on("close", closeOnce);
      ws.on("error", closeOnce);
      const origin = request.headers.origin;
      handle({ kind: "connect", connectionId, origin: typeof origin === "string" ? origin : null });
    });
  });

  const timer = setInterval(() => run(core.tick(Date.now())), options.tickMs ?? DEFAULT_TICK_MS);
  timer.unref();

  return new Promise((resolve, reject) => {
    http.once("error", reject);
    http.listen(options.port, () => {
      const address = http.address();
      const port = typeof address === "object" && address !== null ? address.port : options.port;
      log(`relay listening on :${port}`);
      resolve({
        port,
        close: () =>
          new Promise<void>((done) => {
            clearInterval(timer);
            for (const socket of sockets.values()) {
              socket.terminate();
            }
            wss.close();
            http.close(() => done());
          }),
      });
    });
  });
}

// REQ-SOCK-7: config from the environment, failing closed.
export function configFromEnv(env: NodeJS.ProcessEnv): StartOptions {
  // An empty value is a mistake, not a port: Number("") is 0, which would listen on a random port.
  const port = env.PORT === undefined ? DEFAULT_PORT : env.PORT.trim() === "" ? Number.NaN : Number(env.PORT);
  const maxConnections = Number(env.MAX_CONNECTIONS ?? DEFAULT_MAX_CONNECTIONS);
  const tickMs = Number(env.TICK_MS ?? DEFAULT_TICK_MS);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("PORT must be a whole number from 0 to 65535");
  }
  if (!Number.isInteger(maxConnections) || maxConnections < 1) {
    throw new Error("MAX_CONNECTIONS must be a whole number of at least 1");
  }
  if (!Number.isFinite(tickMs) || tickMs < 1) {
    throw new Error("TICK_MS must be a number of at least 1");
  }
  const allowedOrigins = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return { port, allowedOrigins, maxConnections, tickMs };
}

// Run as the service when this file is the entry point (the bundle), not when a test imports it.
if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const options = configFromEnv(process.env);
    validateOrigins(options.allowedOrigins);
    startRelay(options).catch((error: Error) => {
      console.error(`relay failed to start: ${error.message}`);
      process.exit(1);
    });
  } catch (error) {
    console.error(`relay config: ${(error as Error).message}`);
    process.exit(1);
  }
}

// A bad origin entry stops the start with the field named, as the core's own check does; run it here so the message
// names ALLOWED_ORIGINS, not an internal field.
export function validateOrigins(origins: readonly string[]): void {
  // `null` is what sandboxed iframes and file: pages send, and a path or a trailing slash can never match an Origin
  // header, so each entry must be scheme://host[:port] and nothing else.
  for (const origin of origins) {
    if (!/^https?:\/\/[^/\s?#]+$/.test(origin)) {
      throw new Error(`ALLOWED_ORIGINS: "${origin}" is not an origin like https://host[:port]`);
    }
  }
  try {
    new RelayCore({ allowedOrigins: origins });
  } catch (error) {
    throw new Error(`ALLOWED_ORIGINS: ${(error as Error).message}`);
  }
}
