// Same-screen players (PRD same-screen-multiplayer-01). No Phaser import, so state code can read them too.

// Most whelps in the game at once, counting joysticks and the keyboard together (REQ-29).
export const MAX_WHELPS = 4;

// The device id of the keyboard. A joystick's id is `pad:<browser index>` (see state/players.ts).
export const KEYBOARD_DEVICE = "keyboard";

// On-screen message when a join is refused because four whelps are already in (REQ-29).
export const JOIN_REFUSED_TEXT = "Four whelps are in. Join is closed.";
// How long the refusal message stays on screen, in seconds.
export const JOIN_MESSAGE_SEC = 2.5;

// Whelp colours, one per joinable whelp, by join order (same-screen-multiplayer-04, REQ-52). The first is the original orange.
// Placeholder values, chosen to tell apart on screen; tune in playtesting. Kept clear of the creature teal and the HP and XP bar colours.
export const WHELP_COLORS: readonly number[] = [0xf2a541, 0x4d7cff, 0x8fd95a, 0xb07bff];

// The device id of the on-screen touch controls (mobile-touch-controls REQ-2). It exists only where touch is detected.
export const TOUCH_DEVICE = "touch";
