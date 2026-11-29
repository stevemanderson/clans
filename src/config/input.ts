// Input bindings (PRD 03). No Phaser import, so remapping is a change to this file only.
// Game logic reads named actions (see src/input/InputActions.ts), never a key name or button index.

// Button actions. attack and menu do nothing yet; they are mapped here for PRDs 07 and 09.
export type ButtonAction = "attack" | "menu" | "confirm" | "cancel";
export type DirectionAction = "up" | "down" | "left" | "right";
export type ActionName = ButtonAction | DirectionAction;

// Keyboard: Phaser key names (see Phaser.Input.Keyboard.KeyCodes). Arrow keys and WASD both move.
export const KEYBOARD_BINDINGS: Readonly<Record<ActionName, readonly string[]>> = {
  up: ["UP", "W"],
  down: ["DOWN", "S"],
  left: ["LEFT", "A"],
  right: ["RIGHT", "D"],
  attack: ["SPACE", "J"],
  menu: ["ESC", "I"],
  confirm: ["ENTER", "E"],
  cancel: ["X", "BACKSPACE"],
};

// Gamepad: button indices in the browser's "standard" mapping (Xbox layout; Switch-style pads map the same way).
// Indices 12 to 15 are the D-pad. Any connected pad drives the actions; the left stick drives movement.
export const GAMEPAD_DPAD: Readonly<Record<DirectionAction, number>> = {
  up: 12,
  down: 13,
  left: 14,
  right: 15,
};

export const GAMEPAD_BUTTONS: Readonly<Record<ButtonAction, number>> = {
  confirm: 0, // A / bottom face button
  cancel: 1, // B / right face button
  attack: 2, // X / left face button
  menu: 9, // Start / +
};

// Per-pad overrides for pads whose browser mapping is not "standard", where the button indices above do not match.
// Matched by a substring of the pad's id. Only the buttons listed are overridden; the rest keep the defaults above.
// The SN30 Pro in its current mode reports the X button as index 3 (checked in the browser console, PRD 07 follow-up).
// Its Start button reports as index 11 (reported by Steve, PRD 09), so the pause menu opens on it.
export const GAMEPAD_OVERRIDES: readonly { idContains: string; buttons: Partial<Record<ButtonAction, number>> }[] = [
  { idContains: "SN30 Pro", buttons: { attack: 3, menu: 11 } },
];

// Stick deflection below this length (0 to 1) counts as zero, so stick drift does not move the whelp.
export const STICK_DEAD_ZONE = 0.2;
