// A timer that a hidden tab does not throttle (Network play 02a, REQ-JOIN-3): browsers slow a background tab's timers, but not a
// worker's. The page asks for ticks by id and gets the id back each time.
const running = new Map<number, ReturnType<typeof setInterval>>();
const scope = self as unknown as { onmessage: ((e: MessageEvent<{ cmd: "start" | "stop"; id: number; ms?: number }>) => void) | null; postMessage(m: number): void };

scope.onmessage = (event) => {
  const { cmd, id, ms } = event.data;
  if (cmd === "start" && typeof ms === "number") {
    running.set(id, setInterval(() => scope.postMessage(id), ms));
  } else if (cmd === "stop") {
    const handle = running.get(id);
    if (handle !== undefined) {
      clearInterval(handle);
      running.delete(id);
    }
  }
};
