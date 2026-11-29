// Same-screen players (PRD same-screen-multiplayer-01). No Phaser import, so state code can read them too.

// Most whelps in the game at once, counting joysticks and the keyboard together (REQ-29).
export const MAX_WHELPS = 4;

// The device id of the keyboard. A joystick's id is `pad:<browser index>` (see state/players.ts).
export const KEYBOARD_DEVICE = "keyboard";

// On-screen message when a join is refused because four whelps are already in (REQ-29).
export const JOIN_REFUSED_TEXT = "Four whelps are in. Join is closed.";
// How long the refusal message stays on screen, in seconds.
export const JOIN_MESSAGE_SEC = 2.5;
