// The browser's side of the relay client (Network play 02a, REQ-JOIN-2, 3): the relay's URL, a WebSocket as a Transport, and worker timers.
// The tests do not import this file, because the worker URL below is for the bundler.
import { relayUrl } from "./browser-url";
import { RelayClient, type SocketFactory, type Timers } from "./client";

export function browserSocket(url: string): SocketFactory {
  return (handlers) => {
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      queueMicrotask(() => handlers.onClose(1006, ""));
      return { send: () => {}, close: () => {} };
    }
    socket.addEventListener("open", () => handlers.onOpen());
    // Only text frames are read; a binary frame is ignored.
    socket.addEventListener("message", (event) => {
      if (typeof event.data === "string") {
        handlers.onMessage(event.data);
      }
    });
    socket.addEventListener("close", (event) => handlers.onClose(event.code, event.reason));
    return {
      send: (text) => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(text);
        }
      },
      close: () => socket.close(),
    };
  };
}

// Worker timers, or the page's own when a worker cannot start or later fails (a script that will not load). `dispose` ends the worker, and the
// client calls it whenever it is over, so a connection that never opened does not leave one running.
export function workerTimers(): Timers {
  const intervals = new Map<number, { fn: () => void; ms: number; page: number | null }>();
  let next = 1;
  let worker: Worker | null = null;
  const fallBack = (): void => {
    worker?.terminate();
    worker = null;
    for (const entry of intervals.values()) {
      if (entry.page === null) {
        entry.page = window.setInterval(entry.fn, entry.ms);
      }
    }
  };
  try {
    worker = new Worker(new URL("./heartbeat.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<number>) => intervals.get(event.data)?.fn();
    worker.onerror = fallBack;
  } catch {
    worker = null;
  }
  return {
    setInterval: (fn, ms) => {
      const id = next++;
      const entry = { fn, ms, page: null as number | null };
      intervals.set(id, entry);
      if (worker) {
        worker.postMessage({ cmd: "start", id, ms });
      } else {
        entry.page = window.setInterval(fn, ms);
      }
      return id;
    },
    clearInterval: (handle) => {
      const entry = intervals.get(handle as number);
      if (entry?.page != null) {
        window.clearInterval(entry.page);
      }
      intervals.delete(handle as number);
      worker?.postMessage({ cmd: "stop", id: handle });
    },
    dispose: () => {
      for (const entry of intervals.values()) {
        if (entry.page !== null) {
          window.clearInterval(entry.page);
        }
      }
      intervals.clear();
      worker?.terminate();
      worker = null;
    },
  };
}

// A client for this page, opened by the first host or join.
export function newBrowserClient(onChange: ConstructorParameters<typeof RelayClient>[2]): RelayClient {
  return new RelayClient(browserSocket(relayUrl(window.location)), workerTimers(), onChange);
}
