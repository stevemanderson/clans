// Pause menu rules (PRD 09). Pure functions with no Phaser import.

// The menu action toggles the menu on the frame it is pressed, not on every frame it is held (REQ-27).
// `down` is the action this frame; `wasDown` is the action last frame.
export function nextMenuOpen(open: boolean, down: boolean, wasDown: boolean): boolean {
  const pressed = down && !wasDown;
  return pressed ? !open : open;
}
