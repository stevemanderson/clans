import type { InputActions } from "./InputActions";
import { KEYBOARD_DEVICE } from "../config/players";

// Every action pressed this frame on any device, for a menu that any device may drive. `skipKeyboard` leaves the keyboard out, for a frame in
// which a typed character was taken as text (so the key that typed an S is not also "down").
export function pressedOnAnyDevice(actions: InputActions, skipKeyboard = false): Set<string> {
  const all = new Set<string>();
  for (const device of actions.devices()) {
    if (skipKeyboard && device === KEYBOARD_DEVICE) {
      continue;
    }
    actions.frame(device)?.pressed.forEach((a) => all.add(a));
  }
  return all;
}
