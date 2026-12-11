// Smoothing between two snapshots (Network play 04b). Pure. The host sends a world every 50 ms, and a joiner draws every frame, so what is drawn is the older
// snapshot's position moving to the newer one's over one interval after the newer one arrives, and held at the newer one when no newer one comes.
import { SNAPSHOT_SEND_MS } from "../config/net";
import type { Vec2 } from "./movement";

// A move of more than this many pixels between two snapshots (a respawn, a teleport) is not blended: the thing is drawn where it now is.
export const BLEND_JUMP_PX = 96;

// How far through the blend we are: 0 as the newer snapshot arrives, 1 one interval later. The interval is the time between the two arrivals, held to a
// sensible range so a stalled connection or a burst does not make a crawl or a snap.
export function blendFraction(prevAtMs: number, nextAtMs: number, nowMs: number): number {
  const interval = Math.min(Math.max(nextAtMs - prevAtMs, SNAPSHOT_SEND_MS / 2), SNAPSHOT_SEND_MS * 4);
  const t = (nowMs - nextAtMs) / interval;
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

export function blendPoint(from: Vec2, to: Vec2, t: number): Vec2 {
  if (Math.hypot(to.x - from.x, to.y - from.y) > BLEND_JUMP_PX) {
    return { x: to.x, y: to.y };
  }
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}
