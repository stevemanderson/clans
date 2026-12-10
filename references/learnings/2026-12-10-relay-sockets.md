# Relay sockets — 2026-12-10
**What was built:** The relay core behind WebSockets, as its own service and image. `server/index.ts` gives each socket a server-assigned connection ID, turns each JSON text frame into a core event (`create`, `join`, `message`, `heartbeat`), runs the effects the core returns, and ticks the core's clock every second with the real clock. `npm run relay:build` bundles it with the core and `ws` into one file, and `Dockerfile.relay` ships only that file as UID 1000. The game is untouched and works with no relay.

**Key decisions:**
- **A build step, not a runtime TypeScript loader.** esbuild bundles `server/index.ts`, `src/relay/core.ts` and `ws` into `server/.build/relay.mjs`. The image holds Node and one file, with no `node_modules`. An ESM bundle of CommonJS `ws` needs a `createRequire` banner, and `scripts/run-tests.mjs` carries the same one so a suite can import `ws`.
- **The size limit is the socket layer's for every frame.** The core checks size only on `message`, the one event with `bytes`. A padded `heartbeat`, `create` or `join` got through until the code review caught it, so the socket layer now measures the raw frame before parsing and drops with the core's own size reason. A hard 64 KiB `maxPayload` sits above it so a huge frame is never buffered.
- **After `upgrade` the raw socket is the handler's.** Node removes its own error handler, so a reset on a branch that never reaches `handleUpgrade` (the 404 and the 503) was an uncaught exception that ended the process. The handler attaches an `error` listener first, and the path is compared as text because `new URL("//")` throws. A test sends malformed targets and resets and checks `/healthz` still answers.
- **Backpressure.** A peer that heartbeats but never reads would make `ws` buffer for ever, so a socket whose `bufferedAmount` passes 256 KiB is dropped with `send backlog`. This has no test, because loopback buffers are too large to fill reliably.
- **Fail closed.** `ALLOWED_ORIGINS` empty or unset refuses every origin, and an entry must be `scheme://host[:port]` (`null` and `*` are refused). An empty `PORT` is an error, since `Number("")` is 0.
- **A dropped socket is ignored until it closes.** A `dropped` set holds only live sockets and `closeOnce` clears it, so a drop for an already-gone connection can't leave an entry behind.
- **Decided, not built.** There is no per-address cap, because the service only sees the proxy's address and one address can fill all 200 slots (the Origin check is not access control). Session IDs are about 30 bits and a failed join is refused, not dropped. Both are recorded in the PRD for the ingress and a later slice.

**Patterns introduced:**
- `server/`: I/O around the pure core. `wire.ts` holds the constants with no I/O so the reference generator and the server read the same values. `startRelay({ port, allowedOrigins, limits, tickMs, maxConnections, log })` returns `{ port, close }`, so a test starts it on port 0.
- A socket suite over real sockets (`tests/relay-socket.test.ts`) with short limits, which `npm test` runs.
- A mandatory security audit found two crashes that need no authentication. Run it on any new listener before the first review round ends.

**Files changed:** `server/index.ts`, `server/wire.ts`, `Dockerfile.relay`, `tests/relay-socket.test.ts`, `src/relay/relay-doc.ts` (the Wire format section), `references/documents/network-messages.md`, `scripts/run-tests.mjs`, `package.json` (`relay:build`, `ws`, `@types/ws`, `esbuild`), `tsconfig.json` (includes `server`), `.gitignore`.

**Links:** [Relay sockets PRD](../../docs/prds/completed/network-play-01b-relay-sockets.md), [Network play 01](../../docs/prds/completed/network-play-01-relay.md), [Network messages reference](../documents/network-messages.md), [Relay core](2026-12-10-relay-core.md)
