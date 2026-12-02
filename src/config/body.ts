// Lingering bodies (Raise Dead 01, REQ-163). No Phaser import, so state code can read it too. Checked at startup by
// validateBodyConfig() in state/body.ts. Both values are placeholders, to be tuned in playtesting.

// Seconds a defeated creature's body stays on the map before it is removed.
export const BODY_LIFETIME_SEC = 15;
// Seconds at the end of that time over which the body fades to nothing.
export const BODY_FADE_SEC = 3;
