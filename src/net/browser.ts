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

// Worker timers, or the page's own when a worker cannot start.
export function workerTimers(): Timers {
  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL("./heartbeat.worker.ts", import.meta.url), { type: "module" });
  } catch {
    worker = null;
  }
  if (!worker) {
    return { setInterval: (fn, ms) => window.setInterval(fn, ms), clearInterval: (h) => window.clearInterval(h as number) };
  }
  const callbacks = new Map<number, () => void>();
  let next = 1;
  worker.onmessage = (event: MessageEvent<number>) => callbacks.get(event.data)?.();
  const w = worker;
  return {
    setInterval: (fn, ms) => {
      const id = next++;
      callbacks.set(id, fn);
      w.postMessage({ cmd: "start", id, ms });
      return id;
    },
    clearInterval: (handle) => {
      callbacks.delete(handle as number);
      w.postMessage({ cmd: "stop", id: handle });
      // Each client has one timer, so the worker goes with it.
      if (callbacks.size === 0) {
        w.terminate();
      }
    },
  };
}

// A client for this page, opened by the first host or join.
export function newBrowserClient(onChange: ConstructorParameters<typeof RelayClient>[2]): RelayClient {
  return new RelayClient(browserSocket(relayUrl(window.location)), workerTimers(), onChange);
}
