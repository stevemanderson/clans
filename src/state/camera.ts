// Shared camera for same-screen multiplayer (PRD same-screen-multiplayer-02, REQ-31). Pure functions with no Phaser import,
// so the zoom and centre rules can be checked without a renderer.
import { CAMERA_MIN_ZOOM, CAMERA_PAD_PX, CAMERA_ZOOM_EASE_PER_SEC } from "../config/camera";
import { Vec2 } from "./movement";

export interface Size {
  width: number;
  height: number;
}

// The zoom that fits every point, with a margin around them, on a screen of this size. It is kept between the minimum zoom and
// `maxZoom` (the zoom the map camera starts at), so the camera zooms out as whelps spread and never zooms in past `maxZoom`.
// With no points it returns `maxZoom`. A single point fits at any zoom, so it also gets `maxZoom`.
export function sharedZoom(
  points: readonly Vec2[],
  screen: Size,
  maxZoom: number,
  minZoom: number = CAMERA_MIN_ZOOM,
  padPx: number = CAMERA_PAD_PX,
): number {
  if (points.length === 0) {
    return maxZoom;
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs) + 2 * padPx;
  const spanY = Math.max(...ys) - Math.min(...ys) + 2 * padPx;
  const fit = Math.min(screen.width / spanX, screen.height / spanY);
  // The base zoom wins over the minimum, so the result never zooms in past `maxZoom`, even on a screen so small the base is below the minimum.
  return Math.min(maxZoom, Math.max(minZoom, fit));
}

// Moves the zoom toward its target. The zoom eases so it never jumps. `snap` lands on the target at once (on create and on resize).
export function easeZoom(current: number, target: number, dtSec: number, snap = false): number {
  if (snap) {
    return target;
  }
  const t = 1 - Math.exp(-CAMERA_ZOOM_EASE_PER_SEC * dtSec);
  const next = current + (target - current) * t;
  return Math.abs(target - next) < 0.001 ? target : next;
}

// Where the camera centres: the middle of the box around the points, kept inside the map when the view is smaller than the map.
// `view` is the visible area in world pixels (screen size divided by zoom). With no points it centres on the map.
export function sharedCentre(points: readonly Vec2[], map: Size, view: Size): Vec2 {
  if (points.length === 0) {
    return { x: map.width / 2, y: map.height / 2 };
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return {
    x: clampAxis(cx, map.width, view.width),
    y: clampAxis(cy, map.height, view.height),
  };
}

// The view never shows past the map edge when the map is larger than the view. A view at least as big as the map centres on it.
function clampAxis(centre: number, mapSize: number, viewSize: number): number {
  if (viewSize >= mapSize) {
    return mapSize / 2;
  }
  return Math.min(mapSize - viewSize / 2, Math.max(viewSize / 2, centre));
}
