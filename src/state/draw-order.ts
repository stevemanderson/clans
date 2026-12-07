// The order things standing on the map are drawn in (Map props, REQ-PROP-3): the further down the screen one stands, the later it is drawn.
// No Phaser import.

// Whelps, creatures, minions and props share the depths from STANDING_DEPTH up to one above it: over bodies (8), under effects in flight (11).
export const STANDING_DEPTH = 9;
// Health bars: over everything standing, so a creature behind a prop can still be found (REQ-PROP-5).
export const BAR_DEPTH = 10.5;
// A glow is drawn just behind its owner, and a whelp just in front of anything else standing on the same line.
export const GLOW_BEHIND = 0.000001;
export const WHELP_AHEAD = 0.000002;

const SPAN_PX = 100000;

// The depth for something whose ground line is at `y` world pixels: the bottom of a hitbox, or of a prop's blocked tiles.
export function standingDepth(y: number): number {
  return STANDING_DEPTH + Math.max(0, Math.min(SPAN_PX - 1, y)) / SPAN_PX;
}
