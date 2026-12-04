// Stick maths shared by the pad's sticks and the on-screen touch sticks (mobile-touch-controls REQ-14).
// Pure: no Phaser and no DOM import, so it runs under the test setup.
import { DirectionAction } from "../config/input";
import { unitOrNull } from "./aim";
import { length, Vec2 } from "./movement";

const ZERO: Vec2 = { x: 0, y: 0 };

// A drag offset from a stick's centre, as a vector of length 0 to 1: the offset over the radius, clamped to length 1.
// Direction is kept. A zero or negative radius gives zero.
export function clampStick(offset: Vec2, radius: number): Vec2 {
  const len = length(offset);
  if (radius <= 0 || len === 0) {
    return ZERO;
  }
  const scale = Math.min(len, radius) / radius / len;
  return { x: offset.x * scale, y: offset.y * scale };
}

// A stick vector (length 0 to 1) with the dead zone applied: zero inside it, and outside it rescaled so speed starts at 0
// at the dead zone's edge and reaches 1 at full deflection, instead of jumping to the dead zone's value.
export function rescaleDeadZone(stick: Vec2, deadZone: number): Vec2 {
  const magnitude = length(stick);
  if (magnitude < deadZone || magnitude === 0) {
    return ZERO;
  }
  const scale = (magnitude - deadZone) / (1 - deadZone) / magnitude;
  return { x: stick.x * scale, y: stick.y * scale };
}

// From a drag offset to a stick vector for movement: clamp to the radius, then apply the dead zone.
export function stickFromDrag(offset: Vec2, radius: number, deadZone: number): Vec2 {
  return rescaleDeadZone(clampStick(offset, radius), deadZone);
}

// Unit aim direction of a stick past the dead zone, or null while it is at rest (PRD 13, REQ-41).
export function stickAimDirection(stick: Vec2, deadZone: number): Vec2 | null {
  return length(stick) < deadZone ? null : unitOrNull(stick);
}

// The directions a movement vector pushes, for the lobby and the menus: any push past the dead zone presses that way.
export function pushedDirections(move: Vec2): DirectionAction[] {
  const out: DirectionAction[] = [];
  if (move.y < 0) out.push("up");
  if (move.y > 0) out.push("down");
  if (move.x < 0) out.push("left");
  if (move.x > 0) out.push("right");
  return out;
}

// The D-pad as some pads report it when they have no D-pad buttons: a "hat" axis (index 9) that steps through eight positions from
// -1 (up) clockwise in sevenths, with a value past 1 at rest, or a pair of axes (6 and 7) at -1, 0 or 1. Returns zero when the pad shows
// neither, or the D-pad is at rest. Pure: it takes the axis values as they are.
export function dpadFromAxes(axes: readonly number[]): Vec2 {
  if (axes.length >= 10) {
    const hat = axes[9];
    if (Number.isFinite(hat) && hat >= -1.05 && hat <= 1.05) {
      const step = Math.round((hat + 1) / (2 / 7));
      const HAT: readonly Vec2[] = [
        { x: 0, y: -1 },
        { x: 1, y: -1 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
        { x: -1, y: 1 },
        { x: -1, y: 0 },
        { x: -1, y: -1 },
      ];
      return HAT[Math.min(7, Math.max(0, step))];
    }
    return ZERO;
  }
  if (axes.length === 8) {
    const snap = (v: number): number => (v > 0.5 ? 1 : v < -0.5 ? -1 : 0);
    return { x: snap(axes[6]), y: snap(axes[7]) };
  }
  return ZERO;
}
