// Bottom status strip (PRD 04, extended per whelp by same-screen-multiplayer-02). No Phaser import.

// The strip is a share of the viewport height, kept between a minimum that still fits its text on a
// small phone and a maximum so it does not grow huge on a large screen. Placeholders, to be tuned.
export const HUD_STRIP_RATIO = 0.18;
export const HUD_MIN_STRIP_PX = 44;
export const HUD_MAX_STRIP_PX = 120;

// A whelp's strip narrower than this (four whelps on a phone) shows the short text, e.g. "HP 12/20" (PRD 02, REQ-34).
export const HUD_COMPACT_BELOW_PX = 200;
