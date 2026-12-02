// A message about saving for the player (Persistence 02): a save runs while the scene restarts, so its result is left here and the next
// scene shows it. Plain module state with no Phaser import.
let notice: string | null = null;

export function setSaveNotice(message: string): void {
  notice = message;
}

// The message waiting, once: reading it clears it.
export function takeSaveNotice(): string | null {
  const m = notice;
  notice = null;
  return m;
}
